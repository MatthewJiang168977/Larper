// Command match-inspections marks the places NYC's health department has inspected
// (workers/internal/inspections). It runs weekly as a CronJob, and is safe to rerun.
//
//	DATABASE_URL=... match-inspections
package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/MatthewJiang168977/larper/workers/internal/inspections"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Minute)
	defer cancel()
	url := os.Getenv("INSPECTIONS_URL")
	if url == "" {
		url = inspections.DefaultURL
	}
	venues, err := inspections.Fetch(ctx, &http.Client{Timeout: 3 * time.Minute}, url)
	if err != nil {
		fail(err)
	}
	pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		fail(err)
	}
	defer pool.Close()
	res, err := inspections.Run(ctx, pool, venues)
	if err != nil {
		fail(err)
	}
	slog.Info("done", "venues", res.Venues, "food_places", res.Places, "matched", res.Matched)
}

func fail(err error) {
	slog.Error("match-inspections failed", "err", err)
	os.Exit(1)
}
