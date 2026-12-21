package capstone.api;

import java.util.List;
import java.util.Map;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class JobController {

    private final JdbcTemplate jdbc;
    private final StringRedisTemplate redis;

    public JobController(JdbcTemplate jdbc, StringRedisTemplate redis) {
        this.jdbc = jdbc;
        this.redis = redis;
    }

    /** Không đụng DB/Redis — dùng để kiểm tra container còn sống. */
    @GetMapping("/ping")
    public Map<String, String> ping() {
        return Map.of("status", "pong", "version", "1.0.0");
    }

    @GetMapping("/jobs")
    public List<Map<String, Object>> list() {
        return jdbc.queryForList(
                "SELECT id, payload, status, created_at, done_at FROM jobs ORDER BY id DESC LIMIT 20");
    }

    /** Tạo job: lưu vào Postgres (status=PENDING) rồi đẩy id vào hàng đợi Redis cho worker. */
    @PostMapping("/jobs")
    public ResponseEntity<Map<String, Object>> create(@RequestBody Map<String, String> body) {
        String payload = body.getOrDefault("payload", "hello");
        Long id = jdbc.queryForObject(
                "INSERT INTO jobs(payload, status) VALUES (?, 'PENDING') RETURNING id", Long.class, payload);
        redis.opsForList().leftPush("jobs:queue", String.valueOf(id));
        return ResponseEntity.status(201).body(Map.of("id", id, "status", "PENDING"));
    }
}
