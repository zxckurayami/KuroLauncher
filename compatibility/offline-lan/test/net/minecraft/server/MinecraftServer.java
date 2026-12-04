package net.minecraft.server;

public class MinecraftServer {
    private boolean authentication;
    public boolean spawnAnimals;
    public void setUsesAuthentication(boolean enabled) { authentication = enabled; }
    public void m_129985_(boolean enabled) { setUsesAuthentication(enabled); }
    public void method_3864(boolean enabled) { setUsesAuthentication(enabled); }
    public void setSpawnAnimals(boolean enabled) { spawnAnimals = enabled; }
    public boolean usesAuthentication() { return authentication; }
}
