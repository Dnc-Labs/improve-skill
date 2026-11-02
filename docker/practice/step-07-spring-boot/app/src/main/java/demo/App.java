package demo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import jakarta.annotation.PreDestroy;
import java.util.Map;

@SpringBootApplication
@RestController
public class App {
    public static void main(String[] args) { SpringApplication.run(App.class, args); }

    @GetMapping("/")
    public Map<String, Object> info() {
        Runtime r = Runtime.getRuntime();
        return Map.of(
            "service", "demo",
            "maxHeapMB", r.maxMemory() / 1024 / 1024,
            "cpus", r.availableProcessors()
        );
    }

    @PreDestroy
    public void onShutdown() {
        System.out.println(">>> @PreDestroy CHAY — dang dong connection pool...");
        try { Thread.sleep(500); } catch (InterruptedException ignored) {}
        System.out.println(">>> DON DEP XONG");
    }
}
