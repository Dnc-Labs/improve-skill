public class Zombie {
    public static void main(String[] a) throws Exception {
        // Giả lập app gọi process ngoài (ffmpeg) cho mỗi request.
        // "sh -c 'sleep 1 &'" => shell thoát ngay, để lại sleep MỒ CÔI
        // => kernel giao sleep cho PID 1 (chính là JVM này) nhận nuôi.
        while (true) {
            new ProcessBuilder("sh", "-c", "sleep 1 &").start();
            Thread.sleep(200);
        }
    }
}
