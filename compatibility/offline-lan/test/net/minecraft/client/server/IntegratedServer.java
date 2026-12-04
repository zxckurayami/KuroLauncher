package net.minecraft.client.server;

public class IntegratedServer extends net.minecraft.server.MinecraftServer {
    public boolean m_7038_() {
        // Runtime Forge SRG names, as used by Minecraft 1.20.1 Forge.
        m_129985_(true);
        setSpawnAnimals(true);
        return true;
    }
    public boolean initServer() { return m_7038_(); }
}
