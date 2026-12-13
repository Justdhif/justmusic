CREATE TABLE "album_artists" (
	"album_id" uuid NOT NULL,
	"artist_id" uuid NOT NULL,
	CONSTRAINT "album_artists_album_id_artist_id_pk" PRIMARY KEY("album_id","artist_id")
);

CREATE TABLE "album_tracks" (
	"album_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"track_number" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "album_tracks_album_id_song_id_pk" PRIMARY KEY("album_id","song_id")
);

CREATE TABLE "albums" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"artwork_url" text,
	"release_date" text,
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "artists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"image_url" text,
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "liked_songs" (
	"user_id" text NOT NULL,
	"song_id" uuid NOT NULL,
	"liked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "liked_songs_user_id_song_id_pk" PRIMARY KEY("user_id","song_id")
);

CREATE TABLE "listening_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"song_id" uuid NOT NULL,
	"played_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "pinned_playlists" (
	"user_id" text NOT NULL,
	"playlist_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"pinned_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pinned_playlists_user_id_playlist_id_pk" PRIMARY KEY("user_id","playlist_id"),
	CONSTRAINT "pinned_playlists_position_check" CHECK ("pinned_playlists"."position" >= 0 AND "pinned_playlists"."position" <= 2)
);

CREATE TABLE "playlist_tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"playlist_id" uuid NOT NULL,
	"song_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "playlists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"cover_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "saved_albums" (
	"user_id" text NOT NULL,
	"album_id" uuid NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_albums_user_id_album_id_pk" PRIMARY KEY("user_id","album_id")
);

CREATE TABLE "saved_artists" (
	"user_id" text NOT NULL,
	"artist_id" uuid NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_artists_user_id_artist_id_pk" PRIMARY KEY("user_id","artist_id")
);

CREATE TABLE "song_artists" (
	"song_id" uuid NOT NULL,
	"artist_id" uuid NOT NULL,
	CONSTRAINT "song_artists_song_id_artist_id_pk" PRIMARY KEY("song_id","artist_id")
);

CREATE TABLE "song_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"song_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"playable" boolean DEFAULT false NOT NULL,
	"license" text,
	"attribution" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "songs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"duration_sec" integer,
	"artwork_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "user_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_username_format_check" CHECK ("user_profiles"."username" ~ '^[a-z0-9_]{3,20}$')
);

CREATE TABLE "user_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"theme" text DEFAULT 'dark' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"audio_quality" text DEFAULT 'standard' NOT NULL,
	"crossfade_sec" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_user_id_unique" UNIQUE("user_id")
);

ALTER TABLE "album_artists" ADD CONSTRAINT "album_artists_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "album_artists" ADD CONSTRAINT "album_artists_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "album_tracks" ADD CONSTRAINT "album_tracks_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "album_tracks" ADD CONSTRAINT "album_tracks_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "liked_songs" ADD CONSTRAINT "liked_songs_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "listening_history" ADD CONSTRAINT "listening_history_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "pinned_playlists" ADD CONSTRAINT "pinned_playlists_playlist_id_playlists_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlists"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "playlist_tracks" ADD CONSTRAINT "playlist_tracks_playlist_id_playlists_id_fk" FOREIGN KEY ("playlist_id") REFERENCES "public"."playlists"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "playlist_tracks" ADD CONSTRAINT "playlist_tracks_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "saved_albums" ADD CONSTRAINT "saved_albums_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "saved_artists" ADD CONSTRAINT "saved_artists_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "song_artists" ADD CONSTRAINT "song_artists_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "song_artists" ADD CONSTRAINT "song_artists_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "song_sources" ADD CONSTRAINT "song_sources_song_id_songs_id_fk" FOREIGN KEY ("song_id") REFERENCES "public"."songs"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX "albums_provider_external_idx" ON "albums" USING btree ("provider","external_id");
CREATE INDEX "albums_title_idx" ON "albums" USING btree ("title");
CREATE UNIQUE INDEX "artists_provider_external_idx" ON "artists" USING btree ("provider","external_id");
CREATE INDEX "artists_name_idx" ON "artists" USING btree ("name");
CREATE INDEX "listening_history_user_played_idx" ON "listening_history" USING btree ("user_id","played_at");
CREATE UNIQUE INDEX "pinned_playlists_user_position_idx" ON "pinned_playlists" USING btree ("user_id","position");
CREATE INDEX "playlist_tracks_playlist_idx" ON "playlist_tracks" USING btree ("playlist_id","position");
CREATE INDEX "playlists_user_id_idx" ON "playlists" USING btree ("user_id");
CREATE UNIQUE INDEX "song_sources_provider_external_idx" ON "song_sources" USING btree ("provider","external_id");
CREATE INDEX "song_sources_song_id_idx" ON "song_sources" USING btree ("song_id");
CREATE INDEX "songs_title_idx" ON "songs" USING btree ("title");
CREATE UNIQUE INDEX "user_profiles_username_unique_idx" ON "user_profiles" USING btree ("username");
