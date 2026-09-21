# Use lightweight Node environment
FROM node:18-alpine

# Set the working directory
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install

# Copy the rest of your application code
COPY . .

# Expose the port your Express server uses
EXPOSE 3000

# Command to run the application
CMD ["npm", "start"]