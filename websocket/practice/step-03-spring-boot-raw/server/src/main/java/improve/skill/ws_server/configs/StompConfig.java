package improve.skill.ws_server.configs;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;


@Configuration
@EnableWebSocketMessageBroker

public class StompConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws-stomp")                      // (1) URL để handshake
                .setAllowedOrigins("http://localhost:5173");  // (2) giống bài 1.3
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        ThreadPoolTaskScheduler ts = new ThreadPoolTaskScheduler();
        ts.setPoolSize(1);
        ts.setThreadNamePrefix("hb-");
        ts.initialize();

        registry.enableSimpleBroker("/topic")
                .setHeartbeatValue(new long[]{5000, 5000})
                .setTaskScheduler(ts);                // (3) broker trong RAM, quản lý /topic/**
        registry.setApplicationDestinationPrefixes("/app");   // (4) /app/** đi vào @MessageMapping
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {

            @Override
            public  Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor acc = StompHeaderAccessor.wrap(message);
                String dest = acc.getDestination();

                System.out.println("[IN] " + acc.getCommand() + " " + dest
                        + " session=" + acc.getSessionId()
                        + " thread=" + Thread.currentThread().getName());

                if (StompCommand.SEND.equals(acc.getCommand())
                        && (dest == null || !dest.startsWith("/app/"))) {
                    throw new MessageDeliveryException("SEND chi duoc toi /app/**, bi chan: " + dest);
//                    System.out.println("[DROP] SEND " + dest + " session=" + acc.getSessionId());
//                    return null; // null = không chuyển tiếp message; KHÔNG ném exception
                }

                return message;
            }
        });
    }
}
