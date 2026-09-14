import java.time.LocalTime;

/**
 * App giả lập một service như Spring Boot:
 *  - chạy mãi (giống web server đang lắng nghe request)
 *  - đăng ký shutdown hook (giống @PreDestroy / graceful shutdown của Spring Boot)
 *
 * Shutdown hook của JVM CHỈ chạy khi process nhận được SIGTERM/SIGINT.
 * Nếu bị SIGKILL, nó KHÔNG BAO GIỜ chạy — đó chính là thứ bài học này chứng minh.
 */
public class App {
    public static void main(String[] args) throws Exception {
        log("App khoi dong. PID trong container = " + ProcessHandle.current().pid());

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            log(">>> SHUTDOWN HOOK CHAY <<<");
            log("    dang dong connection pool...");
            try { Thread.sleep(500); } catch (InterruptedException ignored) {}
            log("    dang cho request cuoi cung xong...");
            try { Thread.sleep(500); } catch (InterruptedException ignored) {}
            log(">>> DON DEP XONG, thoat tu te <<<");
        }));

        while (true) {
            log("dang phuc vu request...");
            Thread.sleep(2000);
        }
    }

    static void log(String msg) {
        System.out.println("[" + LocalTime.now().withNano(0) + "] " + msg);
        System.out.flush();
    }
}
