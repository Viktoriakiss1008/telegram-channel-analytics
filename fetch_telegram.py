import html
import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

CHANNEL = "IT_2026_stydentka"
URL = f"https://t.me/s/{CHANNEL}"


def compact(value):
    value = value.strip().replace(" ", "").replace(",", "").upper()
    multiplier = 1
    if value.endswith("K"):
        value, multiplier = value[:-1], 1000
    elif value.endswith("M"):
        value, multiplier = value[:-1], 1000000
    elif value.endswith("B"):
        value, multiplier = value[:-1], 1000000000
    try:
        return int(float(value) * multiplier)
    except ValueError:
        return 0


request = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "uk-UA,en;q=0.8"})
with urllib.request.urlopen(request, timeout=20) as response:
    source = response.read().decode("utf-8", errors="replace")

title_match = re.search(r"<title>(.*?)\s*[–-]\s*Telegram</title>", source)
channel_title = html.unescape(title_match.group(1)).strip() if title_match else CHANNEL
posts = []

for wrap in re.split(r'<div class="tgme_widget_message_wrap[^"]*"', source)[1:]:
    match = re.search(r'data-post="([^"/]+/(\d+))"', wrap)
    if not match:
        continue

    post_id, number = match.group(1), match.group(2)
    views_match = re.search(r'<span class="tgme_widget_message_views">([\d.,KMB]+)</span>', wrap)
    date_match = re.search(r'<time datetime="([^"]+)"', wrap)
    reactions = sum(
        compact(value)
        for value in re.findall(
            r'<span class="tgme_reaction">.*?<b[^>]*>.*?</b>.*?(\d[\d.,]*)</span>',
            wrap,
            flags=re.DOTALL,
        )
    )

    text_match = re.search(r'<div class="tgme_widget_message_text[^"]*"[^>]*>(.*?)</div>\s*</div>', wrap, flags=re.DOTALL)
    if text_match:
        text = re.sub(r"<br\s*/?>", " ", text_match.group(1))
        text = re.sub(r"<[^>]+>", " ", text)
        text = re.sub(r"\s+", " ", html.unescape(text)).strip()
    else:
        text = f"Допис #{number}"

    posts.append({
        "id": post_id,
        "title": text[:100] if text else f"Допис #{number}",
        "date": date_match.group(1)[:10] if date_match else "",
        "time": date_match.group(1)[11:16] if date_match else "",
        "views": compact(views_match.group(1)) if views_match else 0,
        "reactions": reactions,
        "type": "text" if text_match else ("round_video" if "roundvideo_media" in wrap else "media"),
    })

output = {
    "channel": CHANNEL,
    "title": channel_title,
    "updatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    "posts": sorted(posts, key=lambda item: item["date"], reverse=True),
}
Path("analytics.json").write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
