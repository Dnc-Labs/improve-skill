FROM node:22-slim

WORKDIR /app

# ỔN ĐỊNH đặt dưới — dependency đổi vài tuần một lần
COPY package.json .
RUN npm install --omit=dev

# HAY ĐỔI đặt trên — code đổi vài phút một lần
COPY src ./src

# EXPOSE chỉ là TÀI LIỆU, không mở cổng. Phải có -p mới vào được.
EXPOSE 3000

# EXEC form — app LÀ PID 1, tự nhận SIGTERM
CMD ["node", "src/index.js"]
