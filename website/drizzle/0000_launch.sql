CREATE TABLE people(uid TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,blocked INTEGER DEFAULT 0,coins INTEGER DEFAULT 0,claimed TEXT,created INTEGER);
--> statement-breakpoint
CREATE TABLE sessions(token TEXT PRIMARY KEY,uid TEXT REFERENCES people ON DELETE CASCADE,expires INTEGER);
--> statement-breakpoint
CREATE TABLE codes(code TEXT PRIMARY KEY,uid TEXT UNIQUE REFERENCES people ON DELETE CASCADE,expires INTEGER);
--> statement-breakpoint
CREATE TABLE clips(id TEXT PRIMARY KEY,owner TEXT REFERENCES people(name) ON DELETE CASCADE,title TEXT,state TEXT,created INTEGER,premium INTEGER DEFAULT 0,cost INTEGER,feedback TEXT DEFAULT '',ai INTEGER DEFAULT 0);
--> statement-breakpoint
CREATE INDEX feed ON clips(state,created);
--> statement-breakpoint
CREATE TABLE marks(uid TEXT REFERENCES people ON DELETE CASCADE,id TEXT REFERENCES clips ON DELETE CASCADE,saved INTEGER DEFAULT 0,unlocked INTEGER DEFAULT 0,PRIMARY KEY(uid,id));
--> statement-breakpoint
CREATE TABLE config(k TEXT PRIMARY KEY,v TEXT);
--> statement-breakpoint
CREATE TABLE ads(id TEXT PRIMARY KEY,v TEXT,active INTEGER,rate INTEGER);
--> statement-breakpoint
CREATE TABLE views(uid TEXT PRIMARY KEY REFERENCES people ON DELETE CASCADE,id TEXT REFERENCES clips ON DELETE CASCADE,ad TEXT,start INTEGER);
--> statement-breakpoint
CREATE TABLE events(id TEXT PRIMARY KEY,stamp INTEGER,amount INTEGER,campaign TEXT,coins INTEGER);
--> statement-breakpoint
CREATE TABLE payments(id TEXT PRIMARY KEY,day TEXT,source TEXT,note TEXT,amount INTEGER,void INTEGER DEFAULT 0);
--> statement-breakpoint
CREATE UNIQUE INDEX payment_ref ON payments(source,note) WHERE void=0;
--> statement-breakpoint
CREATE TABLE history(stamp INTEGER,detail TEXT);
--> statement-breakpoint
CREATE TABLE leads(id TEXT PRIMARY KEY,uid TEXT,company TEXT,email TEXT,brief TEXT,stamp INTEGER);
