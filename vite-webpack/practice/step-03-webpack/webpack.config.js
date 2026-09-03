const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  // 'development' = build nhanh, code dễ đọc. 'production' = minify, tối ưu, chậm hơn.
  mode: 'development',

  // ============ 1. ENTRY — "bắt đầu đi từ đâu" ============
  // Webpack đứng ở đây rồi bò theo mọi câu import, dựng ra cả cây phụ thuộc.
  entry: './src/app.js',

  // ============ 2. OUTPUT — "gom xong thì đổ ra đâu" ============
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: 'bundle.[contenthash].js',   // hash đổi khi nội dung đổi -> cache busting
    clean: true,                            // xoá dist/ cũ trước mỗi lần build
  },

  // ============ 3. MODULE.RULES — "gặp loại file này thì xử lý bằng LOADER nào" ============
  // Webpack bản thân chỉ hiểu JavaScript. Loader = phiên dịch viên cho các loại file khác.
  module: {
    rules: [
      {
        test: /\.css$/i,                    // gặp file .css thì...
        use: ['style-loader', 'css-loader'], // ...chạy qua 2 loader này (đọc từ PHẢI sang TRÁI)
        // css-loader   : đọc file .css, biến thành một JS module
        // style-loader : lấy JS module đó, lúc runtime tự chèn thẻ <style> vào <head>
      },
    ],
  },

  // ============ 4. PLUGINS — "can thiệp vào TOÀN BỘ quá trình build" ============
  // Loader xử lý TỪNG FILE. Plugin làm những việc ở tầm TOÀN CỤC.
  plugins: [
    new HtmlWebpackPlugin({
      template: './index.html',   // lấy HTML này làm khuôn...
      // ...rồi tự chèn <script src="bundle.<hash>.js"> vào. Không phải sửa tay khi hash đổi.
    }),
  ],

  devtool: 'source-map',   // sinh source map -> debug thấy code gốc, không phải code đã gom
};
