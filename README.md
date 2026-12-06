# CampusConnect – College Event Registration Platform

CampusConnect is a Java Full Stack web application that simplifies college event discovery and registration. Students can explore events and register, while teachers manage events as organizers and administrators manage colleges and access permissions.

## Features

- Student registration and login
- Browse and explore college events
- Event registration and capacity management
- Teacher-based organizer access
- Organizer dashboard and event management
- Admin portal for college and user management
- Role-based access control and JWT authentication

## Tech Stack

**Frontend:** React, JavaScript, Vite

**Backend:** Java, Spring Boot, Spring Security

**Database:** MySQL

**Authentication:** JWT

## Project Structure

- `frontend/` – React frontend application
- `backend/` – Spring Boot REST API

## Running the Project

### Backend
1. Configure your MySQL database.
2. Set the required environment variables and local configuration.
3. Open a terminal inside the `backend` folder.
4. Run:

`.\mvnw.cmd spring-boot:run`

### Frontend
1. Open a terminal inside the `frontend` folder.
2. Install dependencies:

`npm install`

3. Start the development server:

`npm run dev`

Configure database credentials, JWT secrets, and admin bootstrap credentials locally. Never commit real secrets to GitHub.

## Project Status

Developed as a Java Full Stack portfolio project.
