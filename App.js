import mobileAds, {
  AdsConsent,
  BannerAd,
  BannerAdSize,
  TestIds,
} from "react-native-google-mobile-ads";
import { Newspaper } from "lucide-react-native";
import Purchases from "react-native-purchases";
import { Linking } from "react-native";
import { LockKeyhole, Gift } from "lucide-react-native";
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  FlatList,
  TextInput,
  Alert,
  BackHandler,
  Image,
  Share,
  useWindowDimensions,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  RefreshControl,
  AppState,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import {
  Play,
  Home,
  Search,
  Plus,
  Bookmark,
  User,
  ChevronRight,
  Sparkles,
  Upload,
  Trash2,
  ArrowLeft,
  RefreshCw,
} from "lucide-react-native";
import * as Secure from "expo-secure-store";
import * as Picker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import { fetch } from "expo/fetch";
import { VideoView, useVideoPlayer } from "expo-video";
import { useEvent } from "expo";
const API = "https://flicker-shorts.vincent-kafu-2671.chatgpt.site";
const ink = "#202942",
  ivory = "#fffcf8",
  peach = "#fff1ea",
  line = "#e3deda",
  pink = "#be1747",
  muted = "#525e72",
  panel = "#ffffff",
  flex = { flex: 1 },
  row = { flexDirection: "row", alignItems: "center", gap: 12 },
  pad = { padding: 20, gap: 16 },
  center = { alignItems: "center", justifyContent: "center" },
  tabs = ["Videos", "Explore", "Create", "Saved", "Profile", "News"],
  icons = [Home, Search, Plus, Bookmark, User, Newspaper];
const T = ({ children, size = 15, color = ink, bold = false, style }) => (
  <Text
    style={[{ color, fontSize: size, fontWeight: bold ? "800" : "500" }, style]}
  >
    {children}
  </Text>
);
function Btn({ children, onPress, alt, Icon }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        row,
        center,
        {
          opacity: pressed ? 0.65 : 1,
          backgroundColor: alt ? peach : pink,
          borderWidth: 1,
          borderColor: alt ? "#dba2ab" : pink,
          borderRadius: 15,
          padding: 15,
        },
      ]}
    >
      {Icon && <Icon color={alt ? pink : "white"} size={20} />}
      <T bold color={alt ? pink : "white"}>
        {children}
      </T>
    </Pressable>
  );
}
const Field = (p) => (
  <TextInput
    autoCapitalize="none"
    placeholderTextColor={muted}
    style={{
      backgroundColor: panel,
      color: ink,
      borderColor: "#c5bfbc",
      borderWidth: 1,
      padding: 16,
      borderRadius: 14,
      fontSize: 16,
      minHeight: p.multiline ? 145 : 50,
      textAlignVertical: p.multiline ? "top" : "center",
    }}
    {...p}
  />
);
const logo = (
  <View style={row}>
    <Play color={pink} fill={pink} size={30} />
    <T bold size={29} style={{ letterSpacing: -1 }}>
      Qicket
    </T>
  </View>
);
const offline = "offline-device";
function localRequest(path, method, body, headers) {
  const storage = new File(Paths.document, "library.json");
  const clips = storage.exists ? JSON.parse(storage.textSync()) : [];
  const [_, action, id] = path.split("/");
  const clip = clips.find((c) => c.id === id);
  const wallet = new File(Paths.document, "rewards.json");
  const w = wallet.exists ? JSON.parse(wallet.textSync()) : { coins: 0 };
  const today = new Date().toISOString().slice(0, 10);
  if (action === "feed")
    return {
      clips,
      owner: "device",
      ai: false,
      coins: w.coins,
      claimed: w.day === today,
      ads: true,
    };
  if (action === "daily") {
    if (w.day === today) throw Error("Already claimed today");
    w.day = today;
    w.coins += 5;
    wallet.write(JSON.stringify(w));
    return {};
  }
  if (action === "ad")
    return {
      brand: "Luma Audio",
      headline: "Hear the quiet moments.",
      detail: "Wireless headphones for late-night dramas.",
      demo: true,
    };
  if (action === "unlock" || action === "finish") {
    if (!clip?.locked) throw Error("Already unlocked");
    if (action === "unlock") {
      if (w.coins < 5) throw Error("Claim your reward first");
      w.coins -= 5;
      wallet.write(JSON.stringify(w));
    }
    clip.locked = false;
    storage.write(JSON.stringify(clips));
    return {};
  }
  if (action === "account" && wallet.exists) wallet.delete();
  if (action === "upload") {
    const id = String(Date.now()),
      target = new File(Paths.document, id + ".mp4");
    body.copy(target);
    clips.unshift({
      id,
      title: decodeURIComponent(headers["X-Title"]),
      owner: "device",
      state: "draft",
      ai: false,
      saved: false,
    });
  } else if (action === "save") clip.saved = !clip.saved;
  else if (action === "publish") {
    clip.state = "published";
    clip.premium = clip.locked = headers["X-Premium"] === "1";
  } else if (action === "clip" || action === "account") {
    for (const c of [...clips])
      if (action === "account" || c.id === id) {
        const file = new File(Paths.document, c.id + ".mp4");
        if (file.exists) file.delete();
        clips.splice(clips.indexOf(c), 1);
      }
  } else if (action !== "logout")
    throw Error("Connect a server to use this feature.");
  storage.write(JSON.stringify(clips));
  return {};
}
const AdContext = React.createContext(null);
const testBuild = Platform.OS === "ios" ? true : true;
let googleInit;
function SponsorProvider({ children }) {
  const [ads, setAds] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch(API + "/placements")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (live) setAds(data);
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 120000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") load();
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return <AdContext.Provider value={ads}>{children}</AdContext.Provider>;
}
function GoogleBanner({ unit }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    if (!googleInit)
      googleInit = (async () => {
        const c = await AdsConsent.gatherConsent();
        if (!c.canRequestAds) return false;
        await mobileAds().initialize();
        return true;
      })().catch(() => false);
    googleInit.then((ok) => {
      if (live) setReady(ok);
    });
    return () => {
      live = false;
    };
  }, []);
  return ready ? (
    <View style={[center, { gap: 4 }]}>
      <T size={11} color={muted}>
        ADVERTISEMENT
      </T>
      <BannerAd
        unitId={testBuild ? TestIds.BANNER : unit}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: true }}
      />
      <Pressable
        onPress={() =>
          AdsConsent.showPrivacyOptionsForm().catch(() =>
            Alert.alert("No additional privacy settings available."),
          )
        }
      >
        <T size={12} color={muted}>
          Ad privacy choices
        </T>
      </Pressable>
    </View>
  ) : null;
}
function PaidSlot({ name }) {
  const config = React.useContext(AdContext);
  if (!config || config.disabled.includes(name)) return null;
  const ad = config.slots[name],
    unit = config[Platform.OS];
  if (
    !ad &&
    config.googleMobile &&
    unit &&
    ["banner", "inline", "sidebar"].includes(name)
  )
    return <GoogleBanner unit={unit} />;
  if (!ad) return null;
  const content = (
    <View
      style={{
        backgroundColor: peach,
        padding: 14,
        gap: 6,
        borderTopWidth: 1,
        borderColor: line,
      }}
    >
      <T size={11} bold color={pink}>
        {ad.house
          ? "QICKET PROMOTION"
          : ad.demo
            ? "SAMPLE AD"
            : name === "feature"
              ? "SPONSORED FEATURE"
              : "ADVERTISEMENT"}{" "}
        · {ad.brand}
      </T>
      {ad.image && name !== "banner" ? (
        <Image source={{ uri: ad.image }} style={{ height: 130 }} />
      ) : null}
      <T size={16} bold>
        {ad.headline}
      </T>
      {name !== "banner" && ad.detail ? <T size={14}>{ad.detail}</T> : null}
      {ad.url ? (
        <T size={13} color={pink}>
          Learn more ↗
        </T>
      ) : null}
    </View>
  );
  return ad.url ? (
    <Pressable
      accessibilityRole="link"
      onPress={() =>
        Linking.openURL(ad.url).catch(() => Alert.alert("Cannot open link"))
      }
    >
      {content}
    </Pressable>
  ) : (
    content
  );
}
function PreRoll({ ad, done }) {
  const p = useVideoPlayer(ad.video, (player) => player.play());
  useEffect(() => {
    const end = p.addListener("playToEnd", done);
    const error = p.addListener("statusChange", (e) => {
      if (e.status === "error") done();
    });
    return () => {
      end.remove();
      error.remove();
    };
  }, [p, done]);
  return (
    <View style={[flex, { backgroundColor: "black" }]}>
      <VideoView player={p} style={flex} nativeControls contentFit="contain" />
      <View style={[row, { padding: 10, backgroundColor: panel }]}>
        <View style={flex}>
          <T size={12} color={muted}>
            ADVERTISEMENT
          </T>
          <T bold>{ad.brand}</T>
          {ad.url && (
            <Pressable onPress={() => Linking.openURL(ad.url).catch(() => {})}>
              <T color={pink}>Visit website ↗</T>
            </Pressable>
          )}
        </View>
        <Btn onPress={done}>Skip ad</Btn>
      </View>
    </View>
  );
}
let lastAdTime = 0;
function Film({ clip, token }) {
  const config = React.useContext(AdContext);
  const [spot, clear] = useState(() =>
    token !== offline && Date.now() - lastAdTime > 120000
      ? config?.slots?.video
      : null,
  );
  useEffect(() => {
    if (spot?.video) lastAdTime = Date.now();
  }, [spot]);
  const done = React.useCallback(() => clear(null), []);
  return spot?.video ? (
    <PreRoll ad={spot} done={done} />
  ) : (
    <Player clip={clip} token={token} />
  );
}

function Player({ clip, token }) {
  const source = useMemo(
    () =>
      token === offline
        ? { uri: new File(Paths.document, clip.id + ".mp4").uri }
        : {
            uri: API + "/media/" + clip.id + ".mp4",
            headers: { Authorization: "Bearer " + token },
            contentType: "progressive",
          },
    [clip.id, token],
  );
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.play();
  });
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") player.pause();
    });
    return () => sub.remove();
  }, [player]);
  return (
    <View style={[flex, center, { backgroundColor: "black" }]}>
      <VideoView
        style={{ width: "100%", height: "100%" }}
        player={player}
        nativeControls
        contentFit="contain"
      />
      {status === "loading" && (
        <ActivityIndicator style={{ position: "absolute" }} color={pink} />
      )}
      {status === "error" && (
        <View style={{ position: "absolute" }}>
          <T color="white">Playback failed. Check the format or network.</T>
        </View>
      )}
    </View>
  );
}
function AdMovie({ url }) {
  const video = useVideoPlayer(url, (p) => p.play());
  return (
    <VideoView
      player={video}
      contentFit="contain"
      style={{ height: 200 }}
      nativeControls
    />
  );
}
function Sponsor({ ad, close, finish }) {
  const [seconds, tick] = useState(8);
  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState === "active") tick((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <ScrollView
      contentContainerStyle={[pad, { flexGrow: 1, justifyContent: "center" }]}
    >
      <T color={muted}>
        {ad.demo ? "SAMPLE AD  /  FICTIONAL BRAND" : "SPONSORED"}
      </T>
      <View
        style={[
          pad,
          { borderRadius: 24, backgroundColor: peach, paddingVertical: 38 },
        ]}
      >
        <T bold color={pink} size={20}>
          {ad.brand}
        </T>
        {ad.video ? (
          <AdMovie url={ad.video} />
        ) : ad.image ? (
          <Image
            source={{ uri: ad.image }}
            style={{ height: 180, borderRadius: 14 }}
          />
        ) : (
          <View style={[row, center]}>
            {[12, 25, 48, 28, 60, 88, 44, 72, 26, 39, 20, 12].map((v, i) => (
              <View
                key={i}
                style={{
                  width: 6,
                  height: v,
                  borderRadius: 6,
                  backgroundColor: i % 2 ? pink : "#ed7650",
                }}
              />
            ))}
          </View>
        )}
        <T bold size={34}>
          {ad.headline}
        </T>
        <T>{ad.detail}</T>
        {ad.url && (
          <Btn
            alt
            onPress={() =>
              Linking.openURL(ad.url).catch(() =>
                Alert.alert("Cannot open link"),
              )
            }
          >
            Visit website ↗
          </Btn>
        )}
      </View>
      {seconds ? (
        <T bold style={{ textAlign: "center" }}>
          Unlock in {seconds}s
        </T>
      ) : (
        <Btn onPress={finish}>Unlock and watch</Btn>
      )}
      <Btn alt onPress={close}>
        Close without unlocking
      </Btn>
    </ScrollView>
  );
}
const storeKey =
  Platform.OS === "ios"
    ? process.env.EXPO_PUBLIC_RC_IOS
    : process.env.EXPO_PUBLIC_RC_ANDROID;
const pictures = [
  "Container ship at sea",
  "International flags",
  "Island coastline",
  "Mobile technology",
  "Earth from orbit",
  "Central bank",
  "Farmland and wind energy",
  "Press microphones",
  "Fishing boats",
  "Flight above the clouds",
];
function NewsArt({ art = 1, large = false, compact = false }) {
  const [w, width] = useState(0);
  const columns = art < 4 ? 2 : 3,
    index = art < 4 ? art : art - 4;
  const h = compact
      ? Math.max(84, w * 0.8)
      : large
        ? Math.max(180, w * 0.6)
        : 174,
    box = Math.max(w, h);
  return (
    <View
      accessible
      accessibilityLabel={"Editorial illustration · " + pictures[art]}
      style={{
        height: h,
        overflow: "hidden",
        borderRadius: 0,
        backgroundColor: panel,
      }}
      onLayout={(e) => width(e.nativeEvent.layout.width)}
    >
      {w > 0 && (
        <Image
          source={art < 4 ? require("./news.jpg") : require("./features.jpg")}
          resizeMode="stretch"
          style={{
            position: "absolute",
            width: box * columns,
            height: box * 2,
            left: (w - box) / 2 - box * (index % columns),
            top: (h - box) / 2 - box * Math.floor(index / columns),
          }}
        />
      )}
    </View>
  );
}
const desks = ["Politics", "Business", "General News"];
const serif = Platform.OS === "ios" ? "Georgia" : "serif";
const rule = { borderTopWidth: 1, borderColor: line, paddingTop: 14 };
const dateLabel = (n) =>
  new Date(n.date + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const reading = (n) =>
  (n.publisher || "Qicket") +
  "  ·  " +
  Math.max(1, Math.ceil(n.body.trim().split(/\s+/).length / 210)) +
  " min read";
function lineup(stories, topic) {
  const items = stories.filter((n) => topic === "All" || n.category === topic);
  const [lead, ...rest] = items;
  return {
    lead,
    tiles: [],
    side: topic === "All" ? rest.slice(0, 6) : rest,
    more: topic === "All" ? rest.slice(6) : [],
  };
}
function Stamp({ n, small = false }) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        columnGap: 12,
        rowGap: 4,
        alignItems: "center",
      }}
    >
      <T bold size={small ? 10 : 12} color={pink} style={{ letterSpacing: 1 }}>
        {n.category.toUpperCase()}
      </T>
      <T size={small ? 12 : 13} color={muted}>
        {dateLabel(n)}
      </T>
    </View>
  );
}
function News({ exit }) {
  const [list, setList] = useState([]),
    [topic, choose] = useState("All"),
    [failure, fail] = useState(false),
    [open, read] = useState(null),
    [large, enlarge] = useState(false),
    [loading, busy] = useState(true);
  const scroll = useRef(null),
    offset = useRef(0),
    tabsRef = useRef(null),
    request = useRef(0);
  const width = useWindowDimensions().width,
    wide = width >= 370;
  async function reload() {
    const id = ++request.current;
    busy(true);
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 20000);
    try {
      const r = await fetch(API + "/news.json", { signal: controller.signal });
      if (!r.ok) throw Error();
      const rows = (await r.json())
        .filter((n) => n.body?.trim())
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) || (b.changed || 0) - (a.changed || 0),
        );
      if (id === request.current) {
        setList(rows);
        fail(false);
      }
    } catch {
      if (id === request.current) fail(true);
    } finally {
      clearTimeout(timer);
      if (id === request.current) busy(false);
    }
  }
  useEffect(() => {
    reload();
    return () => {
      request.current++;
    };
  }, []);
  const back = () => {
    if (open) {
      read(null);
      return true;
    }
    if (exit) {
      exit();
      return true;
    }
    return false;
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  }, [open, exit]);
  function filter(t) {
    choose(t);
    scroll.current?.scrollTo({ y: 0, animated: false });
    tabsRef.current?.scrollTo({
      x: t === "General News" ? 500 : 0,
      animated: false,
    });
  }
  async function share() {
    const url = API + "/story/" + encodeURIComponent(open.id);
    try {
      await Share.share(
        Platform.OS === "ios"
          ? { message: open.title, url }
          : { title: open.title, message: open.title + "\n" + url },
      );
    } catch {
      Alert.alert("Share article", url);
    }
  }
  const { lead, side, more } = lineup(list, topic);
  const title = (n, size) => (
    <Text
      style={{
        fontFamily: serif,
        fontWeight: "bold",
        fontSize: size,
        lineHeight: size + 5,
        color: ink,
        letterSpacing: -0.55,
      }}
    >
      {n.title}
    </Text>
  );
  const link = (n) => (
    <Pressable
      key={n.id}
      accessibilityRole="link"
      onPress={() => read(n)}
      style={({ pressed }) => [
        rule,
        { flexDirection: "row", gap: 12, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <View style={{ width: "31%" }}>
        <NewsArt art={n.art} compact />
      </View>
      <View style={{ flex: 1, gap: 7 }}>
        {title(n, 18)}
        <T size={12} color={muted}>
          {dateLabel(n)} ·{" "}
          {n.via ? "Based on " + n.via : n.publisher || "Qicket"}
        </T>
      </View>
    </Pressable>
  );
  const heading = (v) => (
    <View
      style={[
        row,
        { borderLeftWidth: 5, borderLeftColor: pink, paddingLeft: 10 },
      ]}
    >
      <T bold size={27} style={{ letterSpacing: -1 }}>
        {v}
      </T>
    </View>
  );
  const related = open
    ? list
        .filter((n) => n.id !== open.id && n.category === open.category)
        .slice(0, 3)
    : [];
  const topButton = (label, action) => (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={({ pressed }) => ({
        paddingVertical: 12,
        paddingHorizontal: 6,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <T bold color={pink} size={14}>
        {label}
      </T>
    </Pressable>
  );
  const page = {
    padding: 17,
    paddingBottom: 38,
    gap: 15,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  };
  if (open)
    return (
      <View style={flex}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 10,
            borderBottomWidth: 1,
            borderColor: line,
            flexWrap: "wrap",
          }}
        >
          {topButton("← News", back)}
          {topButton(large ? "Standard text" : "Larger text", () =>
            enlarge(!large),
          )}
          {topButton("Share ↗", share)}
        </View>
        <ScrollView key={open.id} contentContainerStyle={page}>
          <Stamp n={open} />
          {title(open, 32)}
          <T color={muted}>{reading(open)}</T>
          <T size={19} style={{ lineHeight: 28 }}>
            {open.summary}
          </T>
          <NewsArt art={open.art} large />
          <T size={12} color={muted}>
            AI-generated illustration · {pictures[open.art]}
          </T>
          {open.body
            .split(/\n+/)
            .filter(Boolean)
            .map((p, i) => (
              <React.Fragment key={i}>
                {i === 2 && <PaidSlot name="inline" />}
                <Text
                  key={i}
                  selectable
                  style={{
                    fontFamily: serif,
                    color: ink,
                    fontSize: large ? 25 : 19,
                    lineHeight: large ? 39 : 31,
                  }}
                >
                  {p}
                </Text>
              </React.Fragment>
            ))}
          <T size={14} color={muted} style={rule}>
            {open.credit || "Source"} ·{" "}
            {open.source?.split("/")[2] || open.publisher || "Qicket"}
          </T>
          <PaidSlot name="sidebar" />
          {!!related.length && (
            <T bold size={21}>
              More in {open.category}
            </T>
          )}
          {related.map((n) => link(n))}
          <Btn alt onPress={back}>
            Back to news
          </Btn>
        </ScrollView>
      </View>
    );
  return (
    <View style={[flex, { backgroundColor: "white" }]}>
      {exit && (
        <View style={{ paddingHorizontal: 12, alignItems: "flex-start" }}>
          {topButton("← Back to Qicket", exit)}
        </View>
      )}
      <View style={{ borderBottomWidth: 1, borderColor: line }}>
        <ScrollView
          horizontal
          ref={tabsRef}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 18 }}
        >
          {["All", ...desks].map((t) => (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: t === topic }}
              onPress={() => filter(t)}
              style={{
                paddingVertical: 12,
                borderBottomWidth: 3,
                borderColor: topic === t ? pink : "transparent",
              }}
            >
              <T size={14} bold color={topic === t ? pink : ink}>
                {t}
              </T>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <ScrollView
        key="headlines"
        ref={scroll}
        onScroll={(e) =>
          (offset.current = Math.max(0, e.nativeEvent.contentOffset.y))
        }
        scrollEventThrottle={32}
        onContentSizeChange={() => {
          if (offset.current)
            scroll.current?.scrollTo({ y: offset.current, animated: false });
        }}
        contentContainerStyle={page}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={reload}
            tintColor={pink}
            colors={[pink]}
          />
        }
      >
        <View style={[row, { flexWrap: "wrap" }]}>
          <Text
            style={{
              color: "#b10c32",
              fontWeight: "900",
              fontSize: 40,
              letterSpacing: -2,
            }}
          >
            NEWS
          </Text>
          <T
            size={15}
            bold
            style={{ borderLeftWidth: 1, borderColor: line, paddingLeft: 12 }}
          >
            {topic === "All" ? "World edition" : topic}
          </T>
        </View>
        {failure && (
          <Btn alt onPress={reload}>
            Couldn’t refresh news · Retry
          </Btn>
        )}
        {!lead && !failure && !loading && (
          <T>No stories in this section yet.</T>
        )}
        <PaidSlot name="banner" />
        {lead && (
          <Pressable
            accessibilityRole="link"
            onPress={() => read(lead)}
            style={({ pressed }) => [
              rule,
              { borderColor: ink, gap: 11, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <NewsArt art={lead.art} large />
            <Stamp n={lead} />
            {title(lead, wide ? 30 : 26)}
            <T size={17} color={muted} style={{ lineHeight: 25 }}>
              {lead.summary}
            </T>
            <T color={muted} size={13}>
              {reading(lead)}
            </T>
          </Pressable>
        )}
        {side.slice(0, 2).map(link)}
        <PaidSlot name="inline" />
        {side.slice(2).map(link)}
        <PaidSlot name="feature" />
        {desks.map((t) => {
          const group = more.filter((n) => n.category === t);
          return group.length ? (
            <View key={t} style={[rule, { borderColor: ink, gap: 12 }]}>
              <Pressable accessibilityRole="button" onPress={() => filter(t)}>
                <T bold size={22}>
                  {t} <Text style={{ color: pink }}>›</Text>
                </T>
              </Pressable>
              {group.map((n) => link(n))}
            </View>
          ) : null;
        })}
      </ScrollView>
    </View>
  );
}
function Qicket() {
  const [guestNews, setGuestNews] = useState(false);
  const [ad, A] = useState(null),
    [premium, U] = useState(false);
  const [endpoint, setEndpoint] = useState(API);
  const [token, setToken] = useState(""),
    [ready, setReady] = useState(false),
    [data, set] = useState({ clips: [] }),
    [tab, go] = useState(0),
    [name, N] = useState(""),
    [password, P] = useState(""),
    [signup, S] = useState(false),
    [title, B] = useState(""),
    [prompt, D] = useState(""),
    [query, Q] = useState(""),
    [busy, W] = useState(false),
    [selected, select] = useState(null),
    [height, H] = useState(0),
    [index, I] = useState(0),
    [mode, M] = useState(1),
    [problem, E] = useState("");
  const serial = useRef(0),
    lock = useRef(false);
  async function clear() {
    serial.current++;
    A(null);
    U(false);
    setToken("");
    set({ clips: [] });
    select(null);
    go(0);
    B("");
    D("");
    Q("");
    P("");
    E("");
    await Secure.deleteItemAsync("cloudSession");
  }
  async function api(path, method = "GET", body, headers = {}) {
    if (token === offline) return localRequest(path, method, body, headers);
    if (!API)
      throw Error("Enter a Qicket server address or choose Try offline.");
    const r = await fetch(API + path, {
      method,
      headers: { Authorization: "Bearer " + token, ...headers },
      body,
    });
    const value = await r.json();
    if (!r.ok) {
      if (r.status === 401 && token) await clear();
      throw Error(value.error || "Request failed");
    }
    return value;
  }
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    W(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert("Qicket", e.message);
    } finally {
      lock.current = false;
      W(false);
    }
  }
  async function refresh() {
    const id = ++serial.current;
    try {
      const d = await api("/feed");
      if (serial.current === id) {
        set(d);
        E("");
      }
    } catch (e) {
      if (serial.current === id) E(e.message);
    }
  }
  useEffect(() => {
    Secure.getItemAsync("cloudSession")
      .then((t) => setToken(t || ""))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const rendering = data.clips.some((c) =>
    ["starting", "rendering"].includes(c.state),
  );
  useEffect(() => {
    if (token) {
      refresh();
      const id = setInterval(refresh, rendering ? 6000 : 45000);
      return () => clearInterval(id);
    }
  }, [token, rendering]);
  async function auth() {
    const d = await api(
      "/pair",
      "POST",
      JSON.stringify({ code: password.trim() }),
    );
    await Secure.setItemAsync("cloudSession", d.token);
    P("");
    setToken(d.token);
  }
  async function create() {
    if (!title.trim()) throw Error("Give your short a title.");
    if (mode === 0)
      await api("/generate", "POST", JSON.stringify({ title, prompt }));
    else {
      const r = await Picker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsEditing: false,
      });
      if (r.canceled) return;
      const a = r.assets[0];
      if (a.fileSize > 50000000) throw Error("Choose an MP4 under 50 MB.");
      await api("/upload", "POST", new File(a.uri), {
        "X-Title": encodeURIComponent(title),
        "Content-Type": "video/mp4",
      });
    }
    B("");
    D("");
    go(4);
    await refresh();
  }
  function confirm(label, detail, action) {
    Alert.alert(label, detail, [
      { text: "Cancel" },
      { text: label, style: "destructive", onPress: () => run(action) },
    ]);
  }
  const storeReady = !!(
    data.store &&
    storeKey &&
    API.startsWith("https://") &&
    API === process.env.EXPO_PUBLIC_API_URL
  );
  async function purchase(restore) {
    if (!storeReady) throw Error("Payments are disabled in this build.");
    if (!(await Purchases.isConfigured()))
      Purchases.configure({ apiKey: storeKey, appUserID: data.uid });
    else if ((await Purchases.getAppUserID()) !== data.uid)
      await Purchases.logIn(data.uid);
    if (restore) await Purchases.restorePurchases();
    else {
      const pkg = (await Purchases.getOfferings()).current?.lifetime;
      if (!pkg) throw Error("Lifetime pass unavailable.");
      const ok = await new Promise((resolve) =>
        Alert.alert(
          "Qicket Plus",
          "One payment of " +
            pkg.product.priceString +
            " for all premium videos on this account.",
          [
            { text: "Cancel", onPress: () => resolve(false) },
            { text: "Continue", onPress: () => resolve(true) },
          ],
          { cancelable: false },
        ),
      );
      if (!ok) return;
      try {
        await Purchases.purchasePackage(pkg);
      } catch (e) {
        if (e.userCancelled) return;
        throw e;
      }
    }
    await api("/verify", "POST");
    await refresh();
    Alert.alert("Plus active", "All premium shorts are unlocked.");
  }
  const reward = data.reward ?? 5;
  const claim = () =>
    run(async () => {
      await api("/daily", "POST");
      await refresh();
      Alert.alert(
        reward + " coins collected",
        "Your next daily reward starts at midnight UTC.",
      );
    });
  const wallet = (
    <Pressable
      onPress={
        data.claimed
          ? () =>
              Alert.alert(
                "Daily reward",
                "Come back at midnight UTC for " + reward + " more coins.",
              )
          : claim
      }
      style={[
        row,
        { backgroundColor: peach, padding: 10, borderRadius: 18, gap: 6 },
      ]}
    >
      <Gift color={pink} size={18} />
      <T color={pink} bold>
        {data.coins || 0} coins{!data.claimed ? "  +" + reward : ""}
      </T>
    </Pressable>
  );
  const pass = data.plus ? (
    <T bold color={pink}>
      ✦ Qicket Plus active
    </T>
  ) : storeReady ? (
    <>
      <Btn alt onPress={() => run(() => purchase(false))}>
        Plus · See one-time price
      </Btn>
      <Pressable onPress={() => run(() => purchase(true))}>
        <T color={muted} style={{ textAlign: "center" }}>
          Restore purchase
        </T>
      </Pressable>
    </>
  ) : (
    <T color={muted} style={{ textAlign: "center" }}>
      Plus unlocks all videos. Purchases are currently unavailable.
    </T>
  );
  function renderClip(c) {
    return !c.locked ? (
      <Film key={c.id} clip={c} token={token} />
    ) : (
      <ScrollView
        style={flex}
        contentContainerStyle={[
          pad,
          center,
          { flexGrow: 1, backgroundColor: peach, borderRadius: 22 },
        ]}
      >
        <LockKeyhole color={pink} size={36} />
        <T bold size={25}>
          Unlock this short
        </T>
        <T color={muted}>{c.cost ?? 5} coins · Access lasts while published.</T>
        <View style={{ width: "100%", gap: 12 }}>
          {!data.claimed && (
            <Btn Icon={Gift} onPress={claim}>
              Claim {reward} daily coins
            </Btn>
          )}
          {data.coins >= (c.cost ?? 5) && (
            <Btn
              onPress={() =>
                run(async () => {
                  await api("/unlock/" + c.id, "POST", undefined, {
                    "X-Cost": String(c.cost ?? 5),
                  });
                  await refresh();
                })
              }
            >
              Unlock for {c.cost ?? 5} coins · {data.coins} available
            </Btn>
          )}
          {data.ads && (
            <Btn
              alt
              Icon={Play}
              onPress={() =>
                run(async () =>
                  A({ ...(await api("/ad/" + c.id, "POST")), clipId: c.id }),
                )
              }
            >
              View sponsor · 8s
            </Btn>
          )}
          {pass}
        </View>
      </ScrollView>
    );
  }
  const all = data.clips.filter((c) => c.state === "published"),
    list =
      tab === 4
        ? data.clips.filter((c) => c.owner === data.owner)
        : tab === 3
          ? all.filter((c) => c.saved)
          : tab === 1
            ? all.filter((c) =>
                (c.title + " @" + c.owner)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
            : all;
  const item = data.clips.find((c) => c.id === selected);
  function save(c) {
    return (
      <Pressable
        hitSlop={10}
        accessibilityLabel="Bookmark"
        onPress={() =>
          run(async () => {
            await api("/save/" + c.id, "POST");
            await refresh();
          })
        }
      >
        <Bookmark color={ink} fill={c.saved ? pink : "transparent"} />
      </Pressable>
    );
  }
  function info(c) {
    return (
      <View style={[row, { padding: 16 }]}>
        <View style={flex}>
          <T bold size={19}>
            {c.title}
          </T>
          <T color={muted}>
            @{c.owner}
            {c.ai ? "   ✦ AI generated" : ""}
          </T>
        </View>
        {c.state === "published" && save(c)}
      </View>
    );
  }
  function open(c) {
    if (["draft", "published", "pending", "rejected"].includes(c.state))
      select(c.id);
  }
  const reload = (
    <RefreshControl refreshing={false} onRefresh={refresh} tintColor={pink} />
  );
  const empty = (
    <View style={[pad, center, { paddingVertical: 50 }]}>
      <Play size={44} color={pink} />
      <T bold size={21}>
        {tab === 3
          ? "No bookmarks yet"
          : tab === 1
            ? "No matching shorts"
            : tab === 4
              ? "Your studio is empty"
              : "Be the first to post"}
      </T>
      <T color={muted}>
        {tab === 3
          ? "Bookmark a short while watching."
          : tab === 1
            ? "Try another title or creator."
            : "Generate a scene or upload a video."}
      </T>
      <Btn
        Icon={tab === 3 || tab === 1 ? Home : Plus}
        onPress={() => go(tab === 3 || tab === 1 ? 0 : 2)}
      >
        {tab === 3 || tab === 1 ? "Home" : "Create a short"}
      </Btn>
    </View>
  );
  if (ad)
    return (
      <Sponsor
        ad={ad}
        close={() => A(null)}
        finish={() =>
          run(async () => {
            await api("/finish/" + ad.clipId, "POST");
            A(null);
            await refresh();
          })
        }
      />
    );
  if (guestNews) return <News exit={() => setGuestNews(false)} />;
  if (!ready) return <ActivityIndicator color={pink} />;
  return (
    <KeyboardAvoidingView
      style={flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {!token ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={pad}
        >
          {logo}
          <Image
            source={require("./covers.png")}
            style={{ width: "100%", aspectRatio: 1.5, borderRadius: 22 }}
          />
          <T size={29} bold>
            World news and short films.
          </T>
          <T color={muted}>
            Open Qicket in your browser, sign in and choose a username. Copy the
            one-time code here to connect this phone.
          </T>
          <Btn onPress={() => Linking.openURL(API + "/connect")}>
            Get my sign-in code
          </Btn>
          <Field
            value={password}
            onChangeText={P}
            autoCorrect={false}
            placeholder="One-time code"
            maxLength={24}
          />
          <Btn onPress={() => run(auth)}>Connect this phone</Btn>
          <Btn alt onPress={() => setGuestNews(true)}>
            Read international news
          </Btn>
          <Btn
            alt
            onPress={() => {
              M(1);
              setToken(offline);
            }}
          >
            Try offline
          </Btn>
        </ScrollView>
      ) : item ? (
        <View style={flex}>
          <Pressable
            style={[row, { padding: 16 }]}
            onPress={() => {
              select(null);
              U(false);
            }}
          >
            <ArrowLeft color={ink} />
            <T>Back</T>
          </Pressable>
          {renderClip(item)}
          {info(item)}
          {item.state === "pending" && <T style={pad}>Waiting for review</T>}
          {item.state === "rejected" && (
            <T style={pad}>
              Review feedback ·{" "}
              {item.feedback || "Please revise and upload a new draft."}
            </T>
          )}
          {item.state === "draft" && (
            <>
              <Btn alt onPress={() => U(!premium)}>
                {premium
                  ? "🔒 Premium · Tap to make free"
                  : "Free · Tap to lock this video"}
              </Btn>
              <Btn
                onPress={() =>
                  run(async () => {
                    await api("/publish/" + item.id, "POST", undefined, {
                      "X-Premium": premium ? "1" : "0",
                    });
                    if (token !== offline)
                      Alert.alert(
                        "Submitted for approval",
                        "Track the review in Profile. Your video stays private until approved.",
                      );
                    U(false);
                    select(null);
                    go(0);
                    I(0);
                    await refresh();
                  })
                }
              >
                {token === offline
                  ? "Post on this phone"
                  : "Submit for approval"}
              </Btn>
            </>
          )}
        </View>
      ) : (
        <>
          <View style={[row, { justifyContent: "space-between", padding: 16 }]}>
            {tab === 0 || tab === 5 ? (
              logo
            ) : (
              <T size={26} bold>
                {tab === 2 ? "AI Studio" : tabs[tab]}
              </T>
            )}
            {wallet}
            <Pressable hitSlop={12} onPress={refresh}>
              <RefreshCw color={muted} size={21} />
            </Pressable>
          </View>
          {!!problem && (
            <T color={pink} style={{ padding: 12 }}>
              {problem} · Tap refresh to retry
            </T>
          )}
          {tab === 5 ? (
            <News />
          ) : tab === 0 && all.length ? (
            <View style={flex} onLayout={(e) => H(e.nativeEvent.layout.height)}>
              {height > 0 && (
                <FlatList
                  key={height + all[0].id}
                  data={all}
                  keyExtractor={(c) => c.id}
                  pagingEnabled
                  refreshControl={reload}
                  onLayout={() => I(0)}
                  onMomentumScrollEnd={(e) =>
                    I(Math.round(e.nativeEvent.contentOffset.y / height))
                  }
                  getItemLayout={(_, i) => ({
                    length: height,
                    offset: i * height,
                    index: i,
                  })}
                  renderItem={({ item: c, index: i }) => (
                    <View style={{ height }}>
                      {i === index ? renderClip(c) : <View style={flex} />}
                      {info(c)}
                    </View>
                  )}
                />
              )}
            </View>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              refreshControl={reload}
              contentContainerStyle={pad}
            >
              {tab === 2 ? (
                <>
                  <View style={row}>
                    {["Generate", "Upload"].map((v, i) => (
                      <View style={flex} key={v}>
                        <Btn
                          Icon={i ? Upload : Sparkles}
                          alt={mode !== i}
                          onPress={() => M(i)}
                        >
                          {v}
                        </Btn>
                      </View>
                    ))}
                  </View>
                  <T bold>Title</T>
                  <Field
                    value={title}
                    onChangeText={B}
                    placeholder="The last train"
                    maxLength={80}
                  />
                  {mode === 0 ? (
                    <>
                      <T bold>Scene prompt</T>
                      <Field
                        multiline
                        value={prompt}
                        onChangeText={D}
                        placeholder="At midnight a violinist steps onto an empty train. The camera follows her as the lights flicker…"
                        maxLength={1200}
                      />
                      <T color={muted}>
                        Veo 3.1 Fast • 8 seconds • 9:16 • 720p
                      </T>
                      {data.ai ? (
                        <Btn
                          Icon={Sparkles}
                          onPress={() =>
                            confirm(
                              "Generate",
                              "Your prompt will go to Replicate and use the server’s paid video credits. Find the result in Profile.",
                              create,
                            )
                          }
                        >
                          Generate video
                        </Btn>
                      ) : (
                        <T color={pink}>
                          {token === offline
                            ? "Sign in to an AI-enabled server to generate videos."
                            : "AI is offline. The server needs a Replicate token."}
                        </T>
                      )}
                    </>
                  ) : (
                    <>
                      <T color={muted}>
                        Upload a video you own. H.264 MP4 up to 50 MB works
                        best. Review your draft before publishing.
                      </T>
                      <Btn Icon={Upload} onPress={() => run(create)}>
                        Choose video and upload
                      </Btn>
                    </>
                  )}
                </>
              ) : (
                <>
                  {tab === 1 && <PaidSlot name="banner" />}
                  {tab === 1 && (
                    <Field
                      placeholder="Search titles and creators"
                      value={query}
                      onChangeText={Q}
                    />
                  )}
                  {tab === 4 && (
                    <>
                      <T bold size={22}>
                        @{data.owner}
                      </T>
                      <View
                        style={[
                          pad,
                          {
                            backgroundColor: panel,
                            borderWidth: 1,
                            borderColor: line,
                            borderRadius: 18,
                          },
                        ]}
                      >
                        <T bold size={18}>
                          Daily rewards
                        </T>
                        <T color={muted}>
                          {data.claimed
                            ? "Collected · Resets at midnight UTC"
                            : "Claim " + reward + " coins each day."}
                        </T>
                        {wallet}
                        {pass}
                      </View>
                      <T color={muted}>Drafts, reviews and published shorts</T>
                    </>
                  )}
                  {!list.length
                    ? empty
                    : list.map((c) => (
                        <View
                          key={c.id}
                          style={[
                            row,
                            {
                              backgroundColor: panel,
                              padding: 16,
                              borderRadius: 16,
                            },
                          ]}
                        >
                          <Pressable
                            style={[row, flex]}
                            onPress={() => open(c)}
                          >
                            <Play color={pink} />
                            <View style={flex}>
                              <T bold>{c.title}</T>
                              <T color={muted}>
                                @{c.owner} · {c.state}
                                {c.locked
                                  ? " · Locked"
                                  : c.premium
                                    ? " · Premium"
                                    : ""}
                                {c.ai ? " · AI" : ""}
                              </T>
                            </View>
                            <ChevronRight color={muted} />
                          </Pressable>
                          {tab === 4 ? (
                            <Pressable
                              onPress={() =>
                                confirm(
                                  "Delete video",
                                  "This permanently removes the video. A running generation may still incur charges.",
                                  async () => {
                                    await api("/clip/" + c.id, "DELETE");
                                    await refresh();
                                  },
                                )
                              }
                            >
                              <Trash2 color={muted} />
                            </Pressable>
                          ) : (
                            save(c)
                          )}
                        </View>
                      ))}
                  {tab === 4 && (
                    <>
                      <Btn
                        alt
                        onPress={() =>
                          run(async () => {
                            await api("/logout", "POST");
                            await clear();
                          })
                        }
                      >
                        {token === offline ? "Exit offline mode" : "Sign out"}
                      </Btn>
                      <Pressable
                        onPress={() =>
                          confirm(
                            token === offline
                              ? "Clear offline library"
                              : "Delete account",
                            "Your account and all your videos will be permanently deleted.",
                            async () => {
                              await api("/account", "DELETE");
                              await clear();
                            },
                          )
                        }
                      >
                        <T color={pink} style={{ textAlign: "center" }}>
                          {token === offline
                            ? "Clear offline library"
                            : "Delete account"}
                        </T>
                      </Pressable>
                    </>
                  )}
                </>
              )}
            </ScrollView>
          )}
          <View
            style={[
              row,
              {
                paddingVertical: 11,
                backgroundColor: panel,
                borderTopWidth: 1,
                borderTopColor: line,
              },
            ]}
          >
            {[5, 0, 1, 2, 3, 4].map((i) => {
              const v = tabs[i];
              const Icon = icons[i],
                color = i === tab ? pink : muted;
              return (
                <Pressable
                  key={v}
                  style={[flex, center, { gap: 4 }]}
                  onPress={() => {
                    if (i === 0 && tab !== 0) I(0);
                    go(i);
                  }}
                >
                  <View
                    style={
                      i === 2
                        ? {
                            backgroundColor: pink,
                            borderRadius: 10,
                            paddingHorizontal: 10,
                          }
                        : null
                    }
                  >
                    <Icon color={i === 2 ? "white" : color} />
                  </View>
                  <T size={11} color={color}>
                    {v}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {busy && (
        <View
          style={[
            center,
            { position: "absolute", inset: 0, backgroundColor: "#fffcf8bf" },
          ]}
        >
          <ActivityIndicator size="large" color={pink} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={[flex, { backgroundColor: ivory }]}>
        <SponsorProvider>
          <Qicket />
        </SponsorProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
