CREATE TABLE IF NOT EXISTS public."pinned_playlists" (
	"user_id" text NOT NULL,
	"playlist_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"pinned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pinned_playlists_user_id_playlist_id_pk" PRIMARY KEY("user_id","playlist_id"),
	CONSTRAINT "pinned_playlists_position_check" CHECK ("position" >= 0 AND "position" <= 2),
	CONSTRAINT "pinned_playlists_playlist_id_playlists_id_fk" FOREIGN KEY ("playlist_id") REFERENCES public."playlists"("id") ON DELETE cascade ON UPDATE no action
);

CREATE UNIQUE INDEX IF NOT EXISTS "pinned_playlists_user_position_idx"
	ON public."pinned_playlists" USING btree ("user_id", "position");
