package improve.skill.ws_server.configs;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class EchoHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(EchoHandler.class);
    private final Map<String, ConcurrentWebSocketSessionDecorator> sessions = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        log.info("[OPEN]  id={}", session.getId());
        ConcurrentWebSocketSessionDecorator concurrentWebSocketSessionDecorator = new ConcurrentWebSocketSessionDecorator(session, 5000, 512*1024);
        sessions.putIfAbsent(session.getId(), concurrentWebSocketSessionDecorator);
        log.info("[OPEN] total : {}", sessions.size());
        concurrentWebSocketSessionDecorator.sendMessage(new TextMessage("xin chao tu spring"));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        TextMessage textMessage =  new TextMessage(session.getId().substring(0,8) + " " + message.getPayload());
          this.sessions.values().forEach(ss -> {
              try {
                  ss.sendMessage(textMessage);
              } catch (Exception e) {
                  log.warn("[SENDFAIL] sender={} recipient={} open={} {}",
                          session.getId().substring(0, 8), ss.getId().substring(0, 8), ss.isOpen(), e.toString());
                  try {
                      ss.close(CloseStatus.SERVER_ERROR);
                  } catch (Exception ignored) { }
              }

          });

    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.warn("[ERROR] id={} {}", session.getId(), exception.toString());
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        this.sessions.remove(session.getId());
        log.info("[CLOSE] id={} status={}", session.getId(), status);
        log.info("[CLOSE] total: {}", this.sessions.size());
    }

}
