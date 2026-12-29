# Task Manager

A simple Task Manager application built with Node.js and MySQL, containerized using Docker and Docker Compose.

## Technology Stack

- Node.js
- MySQL
- Docker
- Docker Compose

## Application Features

- Add tasks
- View tasks
- Delete tasks

## Project Architecture

The application runs using two Docker services:

1. `app` - Node.js application
2. `db` - MySQL database

## Docker Volume

The `db` service uses a named volume, `mysql_data`, mounted at `/var/lib/mysql`. It keeps your tasks saved when the MySQL container is stopped, removed or recreated.

## Docker Network

The `app` and `db` services are connected through a custom bridge network, `task-network`. The application reaches MySQL using the service name as its hostname:

```env
DB_HOST=db
DB_PORT=3306
```

## Running the Application

Build and start the containers:

```bash
docker compose up -d --build
```

Check running containers:

```bash
docker compose ps
```

Access the application: <http://localhost:80>

View application logs:

```bash
docker compose logs -f app
```

## Docker Management

List images:

```bash
docker images
```

List volumes:

```bash
docker volume ls
```

List networks:

```bash
docker network ls
```

Inspect the project network:

```bash
docker network inspect projects_task-network
```

Stop and remove containers:

```bash
docker compose down
```

> **Note:** Do not use `docker compose down -v` if you want to preserve the database volume.

## Docker Hub

Docker Hub Repository:



## Screenshots

The `screenshots` directory contains evidence of:

- Docker images
- Docker Hub repository
- Docker volumes
- Docker networks
- Docker Compose services
