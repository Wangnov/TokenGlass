# syntax=docker/dockerfile:1
FROM golang:1.22-alpine AS builder
WORKDIR /src
COPY server/go.mod server/go.sum* ./
RUN go mod download
COPY server/*.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /tokenglass-server .

FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app
COPY --from=builder /tokenglass-server /app/tokenglass-server
COPY web /app/web
COPY pricing.json /app/pricing.json
RUN mkdir -p /data
EXPOSE 8765
VOLUME ["/data"]
ENTRYPOINT ["/app/tokenglass-server"]
CMD ["-addr", "0.0.0.0:8765", "-db", "/data/tokenglass.db", "-web-dir", "/app/web", "-pricing", "/app/pricing.json"]
