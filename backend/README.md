# Wordle Multiplayer Backend

Backend for real-time multiplayer Wordle game built with Node.js, Express, TypeScript, Socket.io, and TypeORM.

## Prerequisites

- Node.js 18+
- Docker and Docker Compose
- MySQL 8.0
- Redis 7

## Setup

1. Clone the repository and navigate to the backend directory.

2. Copy the environment file:
   ```
   cp .env.example .env
   ```

3. Update the `.env` file with your configuration.

4. Start the databases:
   ```
   docker-compose up -d
   ```

5. Install dependencies:
   ```
   npm install
   ```

6. Run the application in development mode:
   ```
   npm run dev
   ```

## Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build the application
- `npm start` - Start the production server
- `npm run typeorm` - Run TypeORM CLI commands
- `npm test` - Run tests

## Project Structure

```
backend/
├── src/
│   ├── config/         # Configuration files
│   ├── controllers/    # Route controllers
│   ├── entities/       # TypeORM entities
│   ├── middleware/     # Express middleware
│   ├── routes/         # API routes
│   ├── services/       # Business logic services
│   ├── socket/         # Socket.io handlers
│   ├── utils/          # Utility functions
│   ├── types/          # TypeScript type definitions
│   └── index.ts        # Application entry point
├── tests/              # Test files
├── .env.example        # Environment variables template
├── docker-compose.yml  # Docker services
├── package.json        # Dependencies and scripts
├── tsconfig.json       # TypeScript configuration
└── README.md           # This file
```

## Technologies Used

- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **TypeScript** - Type-safe JavaScript
- **Socket.io** - Real-time communication
- **TypeORM** - ORM for database operations
- **MySQL** - Primary database
- **Redis** - Caching and session store
- **JWT** - Authentication
- **Winston** - Logging
- **Helmet** - Security middleware
- **CORS** - Cross-origin resource sharing

## API Documentation

API endpoints will be documented here once implemented.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests
5. Submit a pull request

## License

This project is licensed under the ISC License.