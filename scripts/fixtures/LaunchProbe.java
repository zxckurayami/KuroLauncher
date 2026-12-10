import java.lang.management.ManagementFactory;
import java.util.Arrays;
import java.nio.file.Files;
import java.nio.file.Paths;

/** Controlled process used to test the native launcher; never contacts game services. */
public final class LaunchProbe {
    public static void main(String[] args) throws Exception {
        System.out.println("PROBE_ARGS=" + String.join("|", args));
        System.out.println("PROBE_JVM=" + String.join("|", ManagementFactory.getRuntimeMXBean().getInputArguments()));
        System.out.println("PROBE_HEAP=" + Runtime.getRuntime().maxMemory());
        System.out.write(0xff); System.out.write('\n');
        System.out.println("PROBE_AFTER_BINARY");
        int hold = Arrays.asList(args).indexOf("--wait-for-file");
        if (hold >= 0) {
            long deadline = System.currentTimeMillis() + 60000;
            while (!Files.exists(Paths.get(args[hold + 1]))) {
                if (System.currentTimeMillis() > deadline) throw new IllegalStateException("Probe release timed out");
                Thread.sleep(50);
            }
        }
        if (Arrays.asList(args).contains("fatal-zero")) {
            System.err.println("---- Minecraft Crash Report ---- controlled fixture");
        }
        if (Arrays.asList(args).contains("exit-one")) System.exit(1);
    }
}
