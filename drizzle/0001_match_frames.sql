CREATE TABLE "match_frames" (
	"match_id" uuid NOT NULL,
	"step" integer NOT NULL,
	"round" integer NOT NULL,
	"phase" text NOT NULL,
	"decision_ms" integer,
	"frame_json" jsonb NOT NULL,
	"byte_size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "match_frames_match_id_step_pk" PRIMARY KEY("match_id","step")
);
--> statement-breakpoint
ALTER TABLE "match_frames" ADD CONSTRAINT "match_frames_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;