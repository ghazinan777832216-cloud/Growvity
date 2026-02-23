FROM node:20-slim

WORKDIR /app

# Install dependencies
COPY package.json .
RUN npm install

# Copy project files
COPY . .

# Expose Vite default port
EXPOSE 5173

# Run Vite with host binding for Docker
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
