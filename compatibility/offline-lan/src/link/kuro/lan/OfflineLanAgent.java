package link.kuro.lan;

import java.lang.instrument.ClassFileTransformer;
import java.lang.instrument.Instrumentation;
import java.security.ProtectionDomain;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** Host configuration only. Never transforms a login listener or a session service. */
public final class OfflineLanAgent {
    public static final String VERSION = "1.0.0";

    public static void premain(String arguments, Instrumentation instrumentation) {
        final String[] names = arguments == null ? new String[0] : arguments.split(",", -1);
        if (names.length != 3 || !names[0].matches("[a-zA-Z0-9_/$]+")
                || !names[1].matches("[a-zA-Z0-9_$]+") || !names[2].matches("[a-zA-Z0-9_$]+")) {
            throw new IllegalArgumentException("Invalid offline LAN mappings");
        }
        instrumentation.addTransformer(new ClassFileTransformer() {
            @Override
            public byte[] transform(ClassLoader loader, String className, Class<?> redefined,
                    ProtectionDomain domain, byte[] bytes) {
                if (!isIntegratedServer(className, names[0])) return null;
                try {
                    byte[] patched = patch(bytes, names[1], names[2]);
                    if (patched == null) {
                        System.err.println("[LAN] Offline LAN compatibility: disabled (unsupported integrated-server bytecode)");
                    } else {
                        System.out.println("[LAN] Integrated LAN server: offline mode configured (module " + VERSION + ")");
                    }
                    return patched;
                } catch (RuntimeException error) {
                    System.err.println("[LAN] Offline LAN compatibility: disabled (" + error.getMessage() + ")");
                    return null;
                }
            }
        });
    }

    public static boolean isIntegratedServer(String name, String obfuscated) {
        return name != null && (name.equals(obfuscated)
                || name.equals("net/minecraft/client/server/IntegratedServer")
                || name.equals("net/minecraft/class_1132"));
    }

    /**
     * Replace ONLY the constant true passed to IntegratedServer.initServer's
     * inherited setUsesAuthentication(boolean). Instruction sizes, control flow,
     * stack maps and every other class/method remain byte-for-byte unchanged.
     * The integrated server opens no public port until Open to LAN is requested.
     */
    public static byte[] patch(byte[] input, String obfuscatedInit, String obfuscatedSetter) {
        Reader r = new Reader(input);
        if (r.u4() != 0xCAFEBABEL) throw new IllegalArgumentException("Invalid class file");
        r.skip(4);
        int count = r.u2();
        String[] utf = new String[count];
        int[] tag = new int[count], a = new int[count], b = new int[count];
        for (int i = 1; i < count; i++) {
            tag[i] = r.u1();
            switch (tag[i]) {
                case 1: utf[i] = r.utf(); break;
                case 3: case 4: r.skip(4); break;
                case 5: case 6: r.skip(8); i++; break;
                case 7: case 8: case 16: case 19: case 20: a[i] = r.u2(); break;
                case 9: case 10: case 11: case 12: case 17: case 18:
                    a[i] = r.u2(); b[i] = r.u2(); break;
                case 15: r.skip(3); break;
                default: throw new IllegalArgumentException("Unknown constant pool tag");
            }
        }
        r.skip(2);
        String self = utf[a[r.u2()]], parent = utf[a[r.u2()]];
        // Never accept a dedicated server, a listener or an unrelated class.
        if (!"net/minecraft/server/MinecraftServer".equals(parent)) return null;
        r.skip(r.u2() * 2);
        skipMembers(r);
        Set<String> initNames = new HashSet<String>(Arrays.asList("initServer", "method_3823", "m_7038_", obfuscatedInit));
        Set<String> setters = new HashSet<String>(Arrays.asList("setUsesAuthentication", "method_3864", "m_129985_", obfuscatedSetter));
        byte[] output = input.clone();
        int replacements = 0;
        int methods = r.u2();
        for (int m = 0; m < methods; m++) {
            r.skip(2);
            String name = utf[r.u2()], descriptor = utf[r.u2()];
            int attributes = r.u2();
            for (int k = 0; k < attributes; k++) {
                String attribute = utf[r.u2()];
                int length = r.length(), end = r.position + length;
                if ("Code".equals(attribute) && initNames.contains(name) && "()Z".equals(descriptor)) {
                    r.skip(4);
                    int codeLength = r.length(), start = r.position, codeEnd = start + codeLength;
                    int previous = -1, beforePrevious = -1;
                    for (int p = start; p < codeEnd;) {
                        int opcode = input[p] & 255;
                        if (opcode == 182 && previous >= start && beforePrevious >= start
                                && (input[previous] & 255) == 4 && (input[beforePrevious] & 255) == 42) {
                            int reference = readU2(input, p + 1);
                            if (reference < count && tag[reference] == 10) {
                                int nt = b[reference];
                                String owner = utf[a[a[reference]]];
                                if ((self.equals(owner) || parent.equals(owner))
                                        && setters.contains(utf[a[nt]]) && "(Z)V".equals(utf[b[nt]])) {
                                    output[previous] = 3; // ICONST_1 -> ICONST_0
                                    replacements++;
                                }
                            }
                        }
                        beforePrevious = previous;
                        previous = p;
                        p += instructionLength(input, p, start);
                        if (p > codeEnd) throw new IllegalArgumentException("Invalid bytecode length");
                    }
                }
                r.position = end;
            }
        }
        // Refuse ambiguous or changed code rather than editing an unknown method.
        return replacements == 1 ? output : null;
    }

    private static void skipMembers(Reader r) {
        int count = r.u2();
        for (int i = 0; i < count; i++) {
            r.skip(6);
            int attributes = r.u2();
            for (int j = 0; j < attributes; j++) { r.skip(2); r.skip(r.length()); }
        }
    }

    private static int instructionLength(byte[] code, int p, int start) {
        int op = code[p] & 255;
        if (op == 170 || op == 171) {
            int aligned = p + 1 + ((4 - ((p + 1 - start) & 3)) & 3);
            if (op == 170) {
                int low = readI4(code, aligned + 4), high = readI4(code, aligned + 8);
                long size = (long) aligned - p + 12 + ((long) high - low + 1) * 4;
                if (high < low || size > Integer.MAX_VALUE) throw new IllegalArgumentException("Invalid tableswitch");
                return (int) size;
            }
            int pairs = readI4(code, aligned + 4);
            if (pairs < 0 || pairs > code.length / 8) throw new IllegalArgumentException("Invalid lookupswitch");
            return aligned - p + 8 + pairs * 8;
        }
        if (op == 196) return (code[p + 1] & 255) == 132 ? 6 : 4;
        if (op == 185 || op == 186 || op == 200 || op == 201) return 5;
        if (op == 197) return 4;
        if (op == 17 || op == 19 || op == 20 || op == 132 || (op >= 153 && op <= 168)
                || (op >= 178 && op <= 184) || op == 187 || op == 189 || op == 192
                || op == 193 || op == 198 || op == 199) return 3;
        if (op == 16 || op == 18 || (op >= 21 && op <= 25) || (op >= 54 && op <= 58)
                || op == 169 || op == 188) return 2;
        if (op > 201) throw new IllegalArgumentException("Invalid opcode");
        return 1;
    }

    private static int readU2(byte[] bytes, int p) { return ((bytes[p] & 255) << 8) | (bytes[p + 1] & 255); }
    private static int readI4(byte[] bytes, int p) {
        return ((bytes[p] & 255) << 24) | ((bytes[p + 1] & 255) << 16)
                | ((bytes[p + 2] & 255) << 8) | (bytes[p + 3] & 255);
    }

    private static final class Reader {
        final byte[] bytes;
        int position;
        Reader(byte[] bytes) { this.bytes = bytes; }
        int u1() { return bytes[position++] & 255; }
        int u2() { int value = readU2(bytes, position); position += 2; return value; }
        long u4() { long value = readI4(bytes, position) & 0xFFFFFFFFL; position += 4; return value; }
        int length() { long value = u4(); if (value > bytes.length) throw new IllegalArgumentException("Invalid attribute length"); return (int) value; }
        void skip(int count) { position += count; if (count < 0 || position > bytes.length) throw new IllegalArgumentException("Truncated class file"); }
        String utf() {
            int size = u2();
            String value = new String(bytes, position, size, java.nio.charset.StandardCharsets.UTF_8);
            skip(size);
            return value;
        }
    }
}
