# API Reference

## Health

```http
GET /health
GET /api/health
```

Response:

```json
{"status":"ok"}
```

## Analyze images

```http
POST /api/analyze
Content-Type: multipart/form-data
```

Send one to three image fields named `file`. The response preserves the existing fields: `overall_score`, `sub_scores`, `predicted_condition`, `confidence`, `top_predictions`, `dominant_conditions`, `routine`, `filenames`, and `images_analyzed`.

Example:

```powershell
curl.exe -X POST http://localhost/api/analyze `
  -F "file=@front.jpg" `
  -F "file=@left.jpg"
```

Invalid file types, invalid images, or an incorrect number of images return HTTP 400. A missing model returns HTTP 503.