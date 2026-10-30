# Multi-stage Dockerfile for SmartExam (Vite Frontend + Express Backend on Google Cloud Run)

# Stage 1: Build Frontend Assets
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency manifests
COPY package.json package-lock.json* bun.lock* ./

# Install all dependencies (including devDependencies for Vite compilation)
RUN npm install

# Copy source code and config files
COPY . .

# Build production bundle to dist/
RUN npm run build

# Stage 2: Production Server Runner
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Copy package info and install only production dependencies
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

# Copy built frontend assets from builder stage
COPY --from=builder /app/dist ./dist

# Copy backend server script & required runtime files
COPY server.ts ./
COPY firebase-blueprint.json ./

# Expose Cloud Run default port
EXPOSE 8080

# Start server
CMD ["node", "--loader", "ts-node/esm", "server.ts"]
