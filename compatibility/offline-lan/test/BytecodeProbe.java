import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.zip.ZipFile;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import link.kuro.lan.OfflineLanAgent;

public class BytecodeProbe {
    public static void main(String[] arguments) throws Exception {
        if (!OfflineLanAgent.isIntegratedServer(arguments[1], arguments[1])) throw new AssertionError("Target guard");
        if (OfflineLanAgent.isIntegratedServer("net/minecraft/server/network/ServerLoginPacketListenerImpl", arguments[1])) throw new AssertionError("Login listener guard");
        if (OfflineLanAgent.isIntegratedServer("com/mojang/authlib/yggdrasil/YggdrasilMinecraftSessionService", arguments[1])) throw new AssertionError("Session service guard");
        try (ZipFile zip = new ZipFile(arguments[0]); InputStream stream = zip.getInputStream(zip.getEntry(arguments[1] + ".class"))) {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] block = new byte[4096];
            int length;
            while ((length = stream.read(block)) != -1) output.write(block, 0, length);
            byte[] input = output.toByteArray();
            byte[] patched = OfflineLanAgent.patch(input, arguments[2], arguments[3]);
            if (patched == null || patched.length != input.length) throw new AssertionError("Unsupported bytecode");
            int differences = 0;
            for (int i = 0; i < input.length; i++) {
                if (input[i] != patched[i]) {
                    if (input[i] != 4 || patched[i] != 3) throw new AssertionError("Unexpected change");
                    differences++;
                }
            }
            if (differences != 1) throw new AssertionError("Not exactly one boolean constant");
            if (OfflineLanAgent.patch(patched, arguments[2], arguments[3]) != null) throw new AssertionError("Must not re-patch changed bytecode");
            Files.createDirectories(Paths.get(arguments[4]).getParent());
            Files.write(Paths.get(arguments[4]), patched);
            System.out.println("REAL_MINECRAFT_BYTECODE_OK");
        }
    }
}
