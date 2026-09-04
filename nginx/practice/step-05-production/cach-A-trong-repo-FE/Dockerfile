# =========================================================================
#  MULTI-STAGE BUILD — mẫu Dockerfile phổ biến nhất cho SPA (React/Vue/Vite)
#  Ý tưởng: dùng Node để BUILD, rồi VỨT Node đi, chỉ giữ file tĩnh + nginx.
# =========================================================================

# ---------- STAGE 1: BUILD ----------
FROM node:24-alpine AS builder
WORKDIR /app

# Copy package.json TRƯỚC, cài dependency TRƯỚC, rồi mới copy source.
# Lý do: Docker cache theo từng lớp. Source đổi liên tục, dependency thì hiếm khi.
# Tách ra thế này => sửa code không phải npm install lại. (Đúng nguyên tắc
# "tách phần ổn định khỏi phần hay đổi" đã học ở buổi Vite.)
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build          # sinh ra thư mục dist/

# ---------- STAGE 2: RUNTIME ----------
FROM nginx:alpine

# Chỉ lấy KẾT QUẢ BUILD từ stage 1. Toàn bộ node_modules (~200MB) bị bỏ lại.
COPY --from=builder /app/dist /usr/share/nginx/html

# Config nginx nằm ngay trong repo FE này
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# Image cuối cùng chỉ ~25MB (nginx alpine + file tĩnh).
# Nếu dùng node để serve thì image sẽ ~300MB và tốn RAM hơn nhiều lần.
