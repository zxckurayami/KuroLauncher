import java.net.URLClassLoader;
import java.nio.file.Paths;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

public class LanProbe {
    public static void main(String[] arguments) throws Exception {
        boolean enabled = Boolean.parseBoolean(arguments[0]);
        net.minecraft.client.server.IntegratedServer forge = new net.minecraft.client.server.IntegratedServer();
        forge.initServer();
        check(forge.usesAuthentication() == !enabled, "Forge host mode");
        check(forge.spawnAnimals, "Unrelated boolean setter must remain unchanged");
        net.minecraft.class_1132 fabric = new net.minecraft.class_1132();
        fabric.method_3823();
        check(fabric.usesAuthentication() == !enabled, "Fabric host mode");
        check(fabric.spawnAnimals, "Fabric unrelated settings");
        net.minecraft.server.MinecraftServer dedicated = new net.minecraft.server.MinecraftServer();
        dedicated.setUsesAuthentication(true);
        check(dedicated.usesAuthentication(), "Dedicated-server authentication untouched");
        // A separate loader approximates ModLauncher/Knot's isolated game loader.
        try (URLClassLoader isolated = new URLClassLoader(new java.net.URL[] { Paths.get(arguments[1]).toUri().toURL() }, null)) {
            Class<?> type = isolated.loadClass("net.minecraft.client.server.IntegratedServer");
            Object instance = type.newInstance();
            type.getMethod("initServer").invoke(instance);
            check(((Boolean) type.getMethod("usesAuthentication").invoke(instance)) == !enabled, "Isolated game classloader");
        }
        System.out.println("HOST_UUID=" + UUID.nameUUIDFromBytes("OfflinePlayer:Steve".getBytes(StandardCharsets.UTF_8)));
        System.out.println("LAN_PROBE_OK=" + enabled);
    }
    private static void check(boolean value, String message) {
        if (!value) throw new AssertionError(message);
    }
}
