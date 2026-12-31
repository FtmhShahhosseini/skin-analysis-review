# Deployment

## Docker Compose

Install Docker Engine and Compose, then place the production model pair in `models/exported/`:

```text
models/exported/label_map.json
models/exported/skin_disease_efficientnet_20260908_195942.keras
```

From the repository root:

```bash
docker compose build
docker compose up -d
docker compose ps
docker compose logs -f
```

The frontend is published on port 80. The backend is private to the Compose network and is reached through Nginx at `/api/`. Stop the stack with `docker compose down`.

## AWS EC2

Use an Ubuntu or Amazon Linux instance with Docker installed. Allow inbound TCP 80 in the EC2 security group and, for HTTPS, TCP 443. Copy or download the repository and production model artifacts onto the instance, then run:

```bash
git clone <repository-url>
cd Dermalyst
mkdir -p models/exported
# Copy label_map.json and the production .keras file into models/exported/
docker compose up --build -d
curl http://localhost/api/health
```

Open `http://<EC2_PUBLIC_IP>/`. For a real domain, terminate TLS with an external load balancer, Caddy, or host-level Nginx and forward traffic to port 80. Do not publish port 8000 unless direct backend access is specifically needed for administration.

The model can be large, so provide enough disk space and memory for TensorFlow startup. Keep training data, notebooks, checkpoints, and local virtual environments off the production image.

## Environment

Root `.env` is optional for Compose. Supported variables are `FRONTEND_ORIGINS`, `MODEL_DIR`, `MODEL_PATH`, and `LABEL_MAP_PATH`. The frontend uses `VITE_API_URL` only for local Vite development; production leaves it unset and uses the relative Nginx `/api` route.