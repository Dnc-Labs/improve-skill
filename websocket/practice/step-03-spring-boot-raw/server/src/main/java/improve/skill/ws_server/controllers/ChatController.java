package improve.skill.ws_server.controllers;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;


@Controller
public class ChatController {
    @MessageMapping("/chat")          // nhận SEND tới /app/chat
    @SendTo("/topic/chat")            // giá trị return được phát tới /topic/chat
    public ResponseDto chat(String payload, SimpMessageHeaderAccessor headers) {
        return new ResponseDto(headers.getSessionId().substring(0,8), payload);
    }
}

class ResponseDto {
    private String text;
    private String sender;

    public ResponseDto(String sender, String text){
        this.sender = sender;
        this.text = text;
    }


    public String getSender() {
        return sender;
    }

    public void setSender(String sessionId) {
        this.sender = sessionId;
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }
}