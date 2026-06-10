# Stage 1: Build the React application
FROM node:20-alpine AS build-stage

WORKDIR /app

# Copy package requirements
COPY package*.json ./

# Install npm dependencies
RUN npm ci

# Copy all source files
COPY . .

# Compile production build assets
RUN npm run build

# Stage 2: Serve compiled assets using Nginx
FROM nginx:1.25-alpine

# Copy built frontend assets to Nginx server root directory
COPY --from=build-stage /app/dist /usr/share/nginx/html

# Write a custom Nginx configuration to support client-side SPA routing
RUN echo 'server { \
    listen 80; \
    location / { \
        root /usr/share/nginx/html; \
        index index.html index.htm; \
        try_files $uri $uri/ /index.html; \
    } \
    location /static/ { \
        proxy_pass http://backend:8000/static/; \
    } \
}' > /etc/nginx/conf.d/default.conf

# Expose HTTP port
EXPOSE 80

# Start server
CMD ["nginx", "-g", "daemon off;"]
