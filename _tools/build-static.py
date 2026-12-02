from collections import defaultdict
from html import escape
from pathlib import Path
import re

root = Path(__file__).resolve().parent.parent


def fields(path: Path) -> dict:
    text = path.read_text(encoding="utf-8-sig")
    if text.startswith("---\n"):
        text = text.split("---\n", 2)[1]
    elif text.startswith("---\r\n"):
        text = text.split("---\r\n", 2)[1]
    lines = [line for line in text.splitlines() if line.strip() and not line.lstrip().startswith("#")]
    groups = {}
    key = None
    for line in lines:
        top = re.fullmatch(r'("[^"]+"|\w+):\s*(.*)', line)
        if top:
            key, value = top.groups()
            key = key.strip('"')
            groups[key] = [value, []]
        elif key is not None:
            groups[key][1].append(line.strip())

    def scalar(value: str) -> str:
        s = value.strip()
        if (s.startswith('"') and s.endswith('"')) or (s.startswith("'") and s.endswith("'")):
            return s[1:-1]
        return s

    result = {}
    for key, (value, children) in groups.items():
        if value in (">-", "|", ">", "|-"):
            result[key] = " ".join(children)
        elif value:
            result[key] = scalar(value)
        elif children and children[0].startswith("- "):
            if ": " in children[0]:
                rows = []
                last_name = None
                for child in children:
                    if child.startswith("- "):
                        rows.append({})
                        child = child[2:]
                    if ": " in child:
                        name, val = child.split(": ", 1)
                        last_name = name
                        rows[-1][name] = "" if val in (">-", "|", ">", "|-") else scalar(val)
                    elif last_name is not None:
                        rows[-1][last_name] = " ".join(filter(None, [rows[-1][last_name], child]))
                result[key] = rows
            else:
                result[key] = [scalar(child[2:]) for child in children]
        else:
            result[key] = {
                k: scalar(v)
                for k, v in (child.split(": ", 1) for child in children if ": " in child)
            }
    return result


def asset(path: str) -> str:
    return escape(path.lstrip("/"))


def image(path: str, attributes: str) -> str:
    if not (root / path.lstrip("/")).is_file():
        return ""
    return f'<img src="{asset(path)}" {attributes}>'


def heading(title: str, identifier: str, number: str = "", eyebrow: str = "", extra: str = "") -> str:
    if number and eyebrow:
        inner = (
            f'<div class="section-heading-group">'
            f'<span class="section-eyebrow"><span class="eyebrow-num">{escape(number)}</span> / {escape(eyebrow)}</span>'
            f'<h2 id="{identifier}">{title}</h2></div>'
        )
    else:
        inner = f'<h2 id="{identifier}">{title}</h2>'
    return f'<div class="section-heading">{inner}{extra}</div>'


def a(text: str, url: str, cls: str = "") -> str:
    class_attr = f' class="{escape(cls)}"' if cls else ""
    return f'<a{class_attr} href="{escape(url)}">{text}</a>'


ICONS = {
    "scholar": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3Zm-6.5 9.65V16.5c0 2.07 2.91 3.75 6.5 3.75s6.5-1.68 6.5-3.75v-3.85L12 16.2 5.5 12.65Z"/></svg>',
    "rgate": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4h6.8c3.6 0 5.7 1.8 5.7 4.7 0 2.1-1.2 3.7-3.2 4.3L18.5 20h-3.6l-4.1-6.4H7.7V20H4.5V4Zm3.2 2.7v4.4h3.3c1.8 0 2.8-.8 2.8-2.2s-1-2.2-2.8-2.2H7.7Z"/></svg>',
    "orcid": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm-3.3 5.2a1.1 1.1 0 1 1-1.1 1.1 1.1 1.1 0 0 1 1.1-1.1ZM7.8 9.8h1.8v7.1H7.8Zm3.7 0h3.3c2.9 0 4.6 1.5 4.6 3.55S17.7 16.9 14.8 16.9h-3.3Zm1.8 1.5v4.1h1.4c1.9 0 2.9-.8 2.9-2.05s-1-2.05-2.9-2.05Z"/></svg>',
    "github": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.09.68-.22.68-.49v-1.73c-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.63.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.9 1.56 2.35 1.11 2.92.85.09-.66.35-1.11.63-1.37-2.22-.26-4.55-1.13-4.55-5.04 0-1.11.39-2.02 1.03-2.73-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.04A9.38 9.38 0 0 1 12 6.88c.85 0 1.71.12 2.51.35 1.91-1.31 2.75-1.04 2.75-1.04.55 1.41.2 2.45.1 2.71.64.71 1.03 1.62 1.03 2.73 0 3.92-2.34 4.78-4.57 5.03.36.32.68.94.68 1.9v2.81c0 .27.18.59.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"/></svg>',
    "doc": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm1 7V3.5L18.5 9H15ZM8 13h8v1.6H8V13Zm0 3.5h8v1.6H8v-1.6Z"/></svg>',
    "papers": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21V5.5Zm16 0A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2V5.5Z"/></svg>',
    "cv": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm1 7V3.5L18.5 9H15Zm-3 9.2-3.3-3.3 1.1-1.1 1.4 1.4V11h1.6v4.2l1.4-1.4 1.1 1.1L12 18.2Z"/></svg>',
    "mail": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2.2V17h16V7.2l-8 5.2-8-5.2Zm8 3.2 7.5-4.9h-15L12 10.4Z"/></svg>',
    "copy": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3H6a2 2 0 0 0-2 2v12h2V5h10V3Zm3 4H10a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Zm0 14h-9V9h9v12Z"/></svg>',
    "theme": '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 0 8 8 8 8 0 0 0-8-8Zm0 14.2V5.8a6.2 6.2 0 0 1 0 12.4Z"/></svg>',
}


def socials(p: dict) -> list[tuple[str, str, str]]:
    items = [
        ("Google Scholar", "https://scholar.google.com/citations?user=" + p["gscholar"], "scholar"),
        ("ResearchGate", "https://www.researchgate.net/profile/" + p["rgate"], "rgate"),
        ("ORCID", "https://orcid.org/" + p["orcid"], "orcid"),
    ]
    if p.get("github"):
        items.append(("GitHub", "https://github.com/" + p["github"], "github"))
    return items


profiles = {
    "en": fields(root / "_data/profile.yml"),
    "zh-CN": fields(root / "_data/profile_zh.yml"),
}
author_profiles = fields(root / "_data/authors.yml")
papers = sorted(
    (fields(path) for path in (root / "_publications").rglob("*.md")),
    key=lambda p: p["date"],
    reverse=True,
)
journals = [paper for paper in papers if paper.get("kind") != "thesis"]
theses = [paper for paper in papers if paper.get("kind") == "thesis"]

years_map: dict[str, list[dict]] = defaultdict(list)
for paper in journals:
    years_map[paper["pub_date"]].append(paper)
years = {year: years_map[year] for year in sorted(years_map.keys(), reverse=True)}
venues = sorted({p["pub"] for p in journals})

VENUE_SHORT = {
    "Journal of Fluid Mechanics": "JFM",
    "Physics of Fluids": "PoF",
    "Experiments in Fluids": "Exp. Fluids",
    "Science China Physics, Mechanics & Astronomy": "SCPMA",
}

COVER_SIZES = {
    "/assets/images/covers/cover4.jpg": (760, 428),
    "/assets/images/covers/cover5.jpg": (760, 633),
    "/assets/images/covers/cover6.webp": (760, 613),
}

FIGURE_META = {
    ("vortex", 1): {
        "path": "assets/images/research/vortex-1.webp",
        "size": (531, 460),
        "en": "Vortex-sheet-induced interfacial instability comparing experiment and simulation",
        "zh": "涡面诱导界面失稳的实验与数值对比",
    },
    ("vortex", 2): {
        "path": "assets/images/research/vortex-2.webp",
        "size": (1184, 312),
        "en": "Vortex-sheet-induced interfacial rollup and ligament formation",
        "zh": "涡面诱导界面卷起与液丝演化形态",
    },
    ("vortex", 3): {
        "path": "assets/images/research/vortex-3.webp",
        "size": (668, 720),
        "en": "DNS snapshot of 3D multiphase interfacial turbulence and droplet emulsification",
        "zh": "三维多相界面湍流与液滴乳化的直接数值模拟结果",
    },
    ("rmi", 8): {
        "path": "assets/images/research/figure-8.svg",
        "size": (1092, 552),
        "en": "Comparison of classical and present double-interface Richtmyer–Meshkov instability experiments",
        "zh": "经典与本文双界面 Richtmyer–Meshkov 不稳定性实验对比",
    },
    ("rmi", 9): {
        "path": "assets/images/research/figure-9.webp",
        "size": (600, 628),
        "en": "Convergent-geometry shock-tube schlieren images of heavy–light RMI",
        "zh": "汇聚激波管中重–轻型界面不稳定性的纹影实验图像",
    },
    ("rmi", 5): {
        "path": "assets/images/research/figure-5.webp",
        "size": (700, 357),
        "en": "Animated schlieren sequence of shock-induced single-mode interface evolution",
        "zh": "激波诱导单模界面演化的动态纹影实验序列",
    },
    ("rmi", 6): {
        "path": "assets/images/research/figure-6.webp",
        "size": (960, 671),
        "en": "Multi-mode interface profiles comparing soap-film experiments and modal model",
        "zh": "多模界面轮廓的肥皂膜实验与模态理论预测对比",
    },
    ("cav", 7): {
        "path": "assets/images/research/figure-7.webp",
        "size": (1175, 586),
        "en": "Schematic of coupled Plateau–Rayleigh, Rayleigh–Taylor and Kelvin–Helmholtz instability on a ventilated supercavity",
        "zh": "通气超空泡表面 PR–RT–KH 耦合界面不稳定性的物理模型示意图",
    },
}


def author_list(names: list[str], zh: bool = False) -> str:
    authors = []
    for name in names:
        label = "李佳轩" if (zh and name == "Jiaxuan Li") else escape(name)
        if name == "Jiaxuan Li":
            authors.append(f"<strong>{label}</strong>")
        else:
            url = author_profiles.get(name, {}).get("url")
            authors.append(a(label, url) if url else label)
    return ", ".join(authors)


def build_bibtex(paper: dict) -> str:
    thesis = paper.get("kind") == "thesis"
    authors_bib = " and ".join(paper["authors"])
    doi = paper["links"]["Paper"].removeprefix("https://doi.org/")
    first_surname = paper["authors"][0].split()[-1].lower()
    year = paper["pub_date"]
    title_words = re.findall(r"[A-Za-z0-9]+", paper["title"])
    slug = (title_words[0].lower() if title_words else "paper")
    key = f"{first_surname}{year}{slug}"
    if thesis:
        return (
            f"@phdthesis{{{key},\n"
            f"  author = {{{authors_bib}}},\n"
            f"  title = {{{paper['title']}}},\n"
            f"  school = {{University of Science and Technology of China}},\n"
            f"  year = {{{year}}},\n"
            f"  doi = {{{doi}}}\n"
            f"}}"
        )
    cit = paper.get("citation", "")
    m = re.match(r"(\d+),\s*([^\s(]+)", cit)
    vol_line = f"  volume = {{{m.group(1)}}},\n  pages = {{{m.group(2)}}},\n" if m else ""
    return (
        f"@article{{{key},\n"
        f"  author = {{{authors_bib}}},\n"
        f"  title = {{{paper['title']}}},\n"
        f"  journal = {{{paper['pub']}}},\n"
        f"{vol_line}"
        f"  year = {{{year}}},\n"
        f"  doi = {{{doi}}}\n"
        f"}}"
    )


def home(lang: str, publications_page: str) -> str:
    zh = lang == "zh-CN"
    p = profiles[lang]
    aff = p["positions"][0]
    affiliations = image(aff["logo"], 'width="57" height="57" alt=""')
    lab = "https://lmfs.imech.cas.cn/" + ("" if zh else "english/")
    caption = escape(p["portrait_caption"])
    portrait_alt = f"李佳轩在{caption}" if zh else f"Jiaxuan Li at {caption}"
    portrait = image(p["portrait_url"], f'width="735" height="551" fetchpriority="high" alt="{portrait_alt}"')

    social_items = "".join(
        f'<li><a class="social-chip" href="{escape(url)}">{ICONS[icon]}<span>{escape(label)}</span></a></li>'
        for label, url, icon in socials(p)
    )

    def research_card(idx: int, theme: dict, keys: list[tuple[str, int]]) -> str:
        title = escape(theme["name"])
        tag = escape(theme.get("tag", ""))
        figures = []
        for key in keys:
            meta = FIGURE_META[key]
            path = meta["path"]
            width, height = meta["size"]
            alt_text = meta["zh"] if zh else meta["en"]
            dimensions = f' width="{width}" height="{height}" style="--figure-ratio: {width / height:.8f}"'
            if key == ("rmi", 5):
                thumbnail = "assets/images/research/figure-5-preview.webp"
                figures.append(
                    f'<li><a href="{path}" data-caption="{escape(alt_text)}">'
                    f'<picture><source media="(prefers-reduced-motion: reduce)" srcset="{thumbnail}">'
                    f'<img src="{path}" alt="{escape(alt_text)}"{dimensions}></picture></a></li>'
                )
            else:
                figures.append(
                    f'<li><a href="{path}" data-caption="{escape(alt_text)}">'
                    f'<img src="{path}" alt="{escape(alt_text)}"{dimensions}></a></li>'
                )
        gallery_attr = ' data-gallery' if len(keys) > 1 else ""
        card_class = "research-card research-card--single" if len(keys) == 1 else "research-card"
        strip = f'<ul class="research-figures"{gallery_attr} aria-label="{title}">{"".join(figures)}</ul>'
        tag_html = f'<span class="research-tag">{tag}</span>' if tag else ""
        meta_row = f'<div class="research-meta-row"><span class="research-index">{idx:02d}</span>{tag_html}</div>'
        related_link = ""
        if idx == 2:
            rel_label = (
                f"相关成果（{len(journals)} 篇期刊论文与博士论文） &rarr;"
                if zh
                else f"Related publications ({len(journals)} articles &amp; Ph.D. thesis) &rarr;"
            )
            related_link = f'<a class="research-link" href="{publications_page}">{rel_label}</a>'
        copy_block = (
            f'<div class="research-copy">{meta_row}<h3>{title}</h3>'
            f'<p>{escape(theme["description"])}</p>{related_link}</div>'
        )
        return f'<article class="{card_class}">{strip}{copy_block}</article>'

    cards = "\n".join(
        research_card(idx, theme, keys)
        for idx, (theme, keys) in enumerate(
            zip(
                p["research"],
                [
                    [("vortex", 1), ("vortex", 2), ("vortex", 3)],
                    [("rmi", 8), ("rmi", 9), ("rmi", 5), ("rmi", 6)],
                    [("cav", 7)],
                ],
                strict=True,
            ),
            start=1,
        )
    )

    featured = []
    for paper in [item for item in journals if item.get("selected") == "true"][:3]:
        w, h = COVER_SIZES.get(paper.get("cover", ""), (760, 480))
        figure = image(paper["cover"], f'class="paper-figure" alt="" width="{w}" height="{h}"')
        extra_links = "".join(
            a(
                "配套代码" if label == "Code" and zh else escape(label),
                url,
                cls="paper-link-code" if label == "Code" else "",
            )
            for label, url in paper["links"].items()
            if label != "Paper"
        )
        new_badge = (
            f'<span class="paper-badge-new">{"最新" if zh else "New"}</span>'
            if paper["pub_date"] == "2026"
            else ""
        )
        featured.append(
            f'<article class="featured-card">'
            f'<div class="featured-media">{figure}</div>'
            f'<div class="featured-copy">'
            f'<p class="paper-meta">{escape(paper["pub"])} <span aria-hidden="true">·</span> {paper["pub_date"]}{new_badge}</p>'
            f'<h3 lang="en">{a(escape(paper["title"]), paper["links"]["Paper"])}</h3>'
            f'<p class="paper-authors" lang="en">{author_list(paper["authors"])}</p>'
            f'<div class="paper-links"><a href="{escape(paper["links"]["Paper"])}">DOI</a>{extra_links}</div>'
            f'</div></article>'
        )

    def timeline(label: str, entries: list[dict]) -> str:
        rows = []
        for item in entries:
            mark = (
                image(item["logo"], 'alt="" width="40" height="40" loading="lazy"')
                or '<span class="timeline-logo-space" aria-hidden="true"></span>'
            )
            title = escape(item["position"]).replace("&lt;br/&gt;", "<br>")
            rows.append(
                f'<li><span class="timeline-badge">{mark}</span>'
                f'<div class="timeline-body">'
                f'<div class="timeline-head"><strong>{title}</strong><time>{escape(item["date"])}</time></div>'
                f'<span class="timeline-org">{escape(item["name"])}</span>'
                f'</div></li>'
            )
        return f'<div class="timeline"><h3>{label}</h3><ul>{"".join(rows)}</ul></div>'

    appointments = timeline("研究与教学经历" if zh else "Appointments and research experience", p["experience"])
    education = timeline("教育经历" if zh else "Education", p["education"][:3])

    awards_all = p["awards"]
    top_n = 4
    top_awards = "".join(
        f'<li><span class="award-year">{escape(item["date"])}</span>'
        f'<span class="award-name">{item["name"]}</span></li>'
        for item in awards_all[:top_n]
    )
    more_awards = "".join(
        f'<li><span class="award-year">{escape(item["date"])}</span>'
        f'<span class="award-name">{item["name"]}</span></li>'
        for item in awards_all[top_n:]
    )
    more_count = len(awards_all) - top_n
    more_label = (
        f"展开更多荣誉与奖项（{more_count} 项）"
        if zh
        else f"More honours and awards ({more_count})"
    )
    honors_block = (
        f'<div class="honors-block">'
        f'<h3>{"荣誉与奖项" if zh else "Honours and awards"}</h3>'
        f'<ul class="honors-list">{top_awards}</ul>'
        + (
            f'<details class="honors-more"><summary>{more_label}</summary><ul class="honors-list">{more_awards}</ul></details>'
            if more_count > 0
            else ""
        )
        + "</div>"
    )

    wechat = image(
        p["wechat_qrcode"],
        'width="440" height="601" loading="lazy" alt="' + ("微信联系二维码" if zh else "WeChat contact QR code") + '"',
    )
    wechat_prompt = f'<p class="wechat-note">{p["wechat_prompt"]}</p>' if p.get("wechat_prompt") else ""

    hero_facts = (
        f'<dl class="hero-facts">'
        f'<div><dt>{"坐标" if zh else "Location"}</dt><dd>{"北京 · 中科院力学所" if zh else "Beijing · IMCAS"}</dd></div>'
        f'<div><dt>{"方向" if zh else "Focus"}</dt><dd>{"界面不稳定性 · 多相流 DNS" if zh else "Interfacial Instability · Multiphase DNS"}</dd></div>'
        f'</dl>'
    )

    return f"""
<section class="hero" aria-labelledby="name">
  <div class="hero-copy">
    <h1 id="name">{p["primary_name"]}</h1>
    <p class="alternate-name" lang="{'en' if zh else 'zh-CN'}">{p['secondary_name']}</p>
    <div class="affiliation">{affiliations}<div><strong>{aff['name']}</strong>{a(aff['institution'], 'https://www.imech.ac.cn/')}{a(aff['laboratory'], lab)}</div></div>
    <div class="bio">{p['short_bio']}</div>
    <div class="hero-actions">
      <a class="button primary" href="{publications_page}">{ICONS["papers"]}<span>{"全部学术成果" if zh else "Publications"}</span></a>
      <a class="button secondary" href="{asset(p['resume'])}">{ICONS["cv"]}<span>{"学术简历 (CV)" if zh else "Curriculum vitae"}</span></a>
    </div>
    <ul class="profile-links">{social_items}</ul>
  </div>
  <div class="hero-aside">
    <figure class="hero-portrait">{portrait}<figcaption>{caption}</figcaption></figure>
    {hero_facts}
  </div>
</section>
<section class="section" id="research" aria-labelledby="research-title">
  {heading('研究方向' if zh else 'Research', 'research-title', '01', '研究方向' if zh else 'RESEARCH')}
  <div class="research-grid">{cards}</div>
</section>
<section class="section" aria-labelledby="selected-title">
  {heading('精选论文' if zh else 'Selected papers', 'selected-title', '02', '精选论文' if zh else 'SELECTED PAPERS', a('查看全部论文' if zh else 'All publications', publications_page))}
  <div class="featured-grid">{''.join(featured)}</div>
</section>
<section class="section" aria-labelledby="background-title">
  {heading('学术经历' if zh else 'Academic background', 'background-title', '03', '学术经历' if zh else 'BACKGROUND')}
  <div class="background-grid">{appointments}{education}</div>
  {honors_block}
</section>
<section class="section contact" aria-labelledby="contact-title">
  <div class="contact-intro"><span class="section-eyebrow"><span class="eyebrow-num">04</span> / {"联系" if zh else "CONTACT"}</span><h2 id="contact-title">{"联系" if zh else "Contact"}</h2><p>{"欢迎就界面不稳定性、多相流与激波动力学开展学术交流。" if zh else "I welcome discussions and collaborations on interfacial instability, multiphase flow and shock dynamics."}</p></div>
  <div class="contact-actions">
    <div class="contact-email">
      <a class="button primary" href="mailto:{escape(p["email"])}">{ICONS["mail"]}<span>{escape(p["email"])}</span></a>
      <button type="button" class="button secondary copy-btn" data-copy-email="{escape(p["email"])}" hidden>{ICONS["copy"]}<span>{"复制" if zh else "Copy"}</span></button>
    </div>
    <div class="contact-email-secondary">
      <span class="email-tag">{"中科大" if zh else "USTC"}</span>
      <a class="secondary-mail-link" href="mailto:{escape(p["email_secondary"])}">{escape(p["email_secondary"])}</a>
      <button type="button" class="copy-inline-btn" data-copy-email="{escape(p["email_secondary"])}" hidden>{ICONS["copy"]}<span>{"复制" if zh else "Copy"}</span></button>
    </div>
    <div class="contact-extras"><details class="wechat-details"><summary>{"微信二维码" if zh else "WeChat QR code"}</summary><div class="wechat-card">{wechat}{wechat_prompt}</div></details></div>
  </div>
</section>"""


def publications(lang: str) -> str:
    zh = lang == "zh-CN"
    p = profiles[lang]
    social_items = "".join(
        f'<a class="social-chip" href="{escape(url)}">{ICONS[icon]}<span>{escape(label)}</span></a>'
        for label, url, icon in socials(p)
    )
    nav = "".join(
        f'<a data-year-link href="#year-{year}"><span>{year}</span><span class="year-count">({len(entries)})</span></a>'
        for year, entries in years.items()
    )

    venue_counts = defaultdict(int)
    for item in journals:
        venue_counts[item["pub"]] += 1

    filter_pills = ['<button type="button" class="filter-pill" data-journal-filter="" aria-pressed="true">' + ("全部期刊" if zh else "All") + "</button>"]
    for v in venues:
        short = VENUE_SHORT.get(v, v)
        filter_pills.append(
            f'<button type="button" class="filter-pill" data-journal-filter="{escape(v)}" aria-pressed="false" title="{escape(v)}">{escape(short)} <span class="pill-count">{venue_counts[v]}</span></button>'
        )

    def render_abstract_paragraphs(text: str) -> str:
        paras = [part.strip() for part in text.split("||") if part.strip()]
        return "".join(f"<p>{escape(para)}</p>" for para in paras)

    def item(paper: dict, num: int | None = None) -> str:
        thesis = paper.get("kind") == "thesis"
        selected = not thesis and paper.get("selected") == "true"
        journal_attr = "__thesis__" if thesis else paper["pub"]
        selected_attr = ' data-selected="true"' if selected else ""
        attrs = f' data-paper data-journal="{escape(journal_attr)}"{selected_attr}'
        title = escape(paper["title_zh"] if thesis and zh else paper["title"])
        title_lang = "zh-CN" if thesis and zh else "en"
        pub_label = paper["pub_zh"] if (thesis and zh and paper.get("pub_zh")) else paper["pub"]
        citation_label = paper["citation_zh"] if (thesis and zh and paper.get("citation_zh")) else paper["citation"]
        authors = author_list(paper["authors"], zh=(thesis and zh))
        doi = escape(paper["links"]["Paper"])
        additional_links = "".join(
            a(
                "配套代码" if label == "Code" and zh else escape(label),
                url,
                cls="paper-link-code" if label == "Code" else "",
            )
            for label, url in paper["links"].items()
            if label != "Paper"
        )
        bibtex = escape(build_bibtex(paper))
        bib_btn = f'<button type="button" class="bibtex-btn" data-copy-bibtex="{bibtex}" hidden>{ICONS["copy"]}<span>BibTeX</span></button>'
        abs_raw = paper.get("abstract_zh", "") if (thesis and zh and paper.get("abstract_zh")) else paper.get("abstract", "")
        summary = "摘要" if zh else "Abstract"
        details = f'<details class="paper-abstract"><summary>{summary}</summary><div class="abstract-body">{render_abstract_paragraphs(abs_raw)}</div></details>' if abs_raw else ""
        if thesis:
            num_badge = f'<span class="paper-num paper-num--thesis">{"博士" if zh else "Ph.D."}</span>'
        else:
            num_badge = f'<span class="paper-num">[{num:02d}]</span>'
        selected_badge = f'<span class="paper-badge-selected">{"代表作" if zh else "Selected"}</span>' if selected else ""
        return f"""<article class="paper-row"{attrs}>
  {num_badge}
  <div class="paper-body">
    <p class="paper-meta">{escape(pub_label)}<span aria-hidden="true"> · </span>{escape(citation_label)}{selected_badge}</p>
    <h3 lang="{title_lang}"><a href="{doi}">{title}</a></h3>
    <p class="paper-authors" lang="{'zh-CN' if (thesis and zh) else 'en'}">{authors}</p>
    <div class="paper-links"><a href="{doi}">DOI<span class="visually-hidden"> {doi.removeprefix('https://doi.org/')}</span></a>{additional_links}{bib_btn}</div>
    {details}
  </div>
</article>"""

    counter = len(journals)
    section_parts = []
    for year, entries in years.items():
        rows = []
        for entry in entries:
            rows.append(item(entry, counter))
            counter -= 1
        section_parts.append(
            f'<section id="year-{year}" data-year="{year}" class="paper-year" aria-labelledby="title-{year}"><h2 id="title-{year}">{year}</h2>{"".join(rows)}</section>'
        )
    sections = "".join(section_parts)

    return f"""
<div class="page-intro">
  <h1 class="visually-hidden">{"学术成果" if zh else "Publications"}</h1>
  <div class="profile-links">{social_items}</div>
</div>
<div class="publication-layout" data-publications>
  <aside class="year-nav" aria-label="{'按年浏览' if zh else 'Browse by year'}">
    <span class="year-nav-heading">{"期刊论文" if zh else "Journal articles"}</span>{nav}<a href="#thesis">{"博士论文" if zh else "Doctoral thesis"}</a>
  </aside>
  <div class="publication-content">
    <div class="publication-filters" hidden data-filters>
      <div class="filter-search"><label for="paper-search">{"搜索论文" if zh else "Search publications"}</label><input id="paper-search" type="search" placeholder="{'题名、作者、期刊或 DOI' if zh else 'Title, author, journal or DOI'}" autocomplete="off"></div>
      <div class="filter-pills" role="group" aria-label="{'按期刊筛选' if zh else 'Filter by journal'}">{"".join(filter_pills)}</div>
      <div class="filter-toolbar">
        <p class="filter-status" aria-live="polite" data-paper-count></p>
        <button type="button" class="filter-action" data-toggle-abstracts>{"展开全部摘要" if zh else "Expand all abstracts"}</button>
      </div>
    </div>
    <p class="empty-results" hidden data-empty>{"没有找到匹配的论文。" if zh else "No publications match your search."}</p>
    {sections}
    <section id="thesis" data-year="thesis" class="paper-year" aria-labelledby="thesis-title"><h2 id="thesis-title">{"博士学位论文" if zh else "Doctoral thesis"}</h2>{''.join(item(t) for t in theses)}</section>
  </div>
</div>"""


def not_found_body() -> str:
    return """
<section class="not-found">
  <p class="research-tag">404</p>
  <h1>Page not found <span aria-hidden="true">·</span> 页面未找到</h1>
  <p>The page you requested could not be found or may have been moved. 您访问的页面不存在或已移动。</p>
  <div class="hero-actions">
    <a class="button primary" href="index.html">English Home</a>
    <a class="button secondary" href="zh.html">中文主页</a>
    <a class="button secondary" href="publications.html">Publications</a>
  </div>
</section>"""


def document(lang: str, file: str, kind: str, title: str, description: str) -> str:
    zh = lang == "zh-CN"
    home_page = "zh.html" if zh else "index.html"
    publication_page = "publications-zh.html" if zh else "publications.html"
    alternate_home = "index.html" if zh else "zh.html"
    alternate_publication = "publications.html" if zh else "publications-zh.html"
    alternate = alternate_home if kind == "home" else alternate_publication
    alternate_lang = "en" if zh else "zh-CN"
    p = profiles[lang]
    current = ' aria-current="page"'
    canonical = "https://jia-xuan.li/" + ("" if file == "index.html" else file)
    other_url = "https://jia-xuan.li/" + ("" if alternate == "index.html" else alternate)
    og_image = "https://jia-xuan.li/assets/images/photos/me.webp"
    favicon = '<link rel="icon" type="image/png" href="assets/images/badges/imech.png">' if (root / "assets/images/badges/imech.png").is_file() else ""

    if kind == "404":
        main_html = not_found_body()
        head_links = f'{favicon}'
        lang_link = '<a class="language" href="zh.html" hreflang="zh-CN" lang="zh-CN">中文</a>'
    else:
        main_html = home(lang, publication_page) if kind == "home" else publications(lang)
        head_links = (
            f'<meta property="og:type" content="website">\n'
            f'  <meta property="og:url" content="{canonical}">\n'
            f'  <meta property="og:image" content="{og_image}">\n'
            f'  <link rel="canonical" href="{canonical}">\n'
            f'  <link rel="alternate" hreflang="{alternate_lang}" href="{other_url}">\n'
            f'  <link rel="alternate" hreflang="x-default" href="https://jia-xuan.li/">\n'
            f'  {favicon}'
        )
        lang_link = f'<a class="language" href="{alternate}" hreflang="{alternate_lang}" lang="{alternate_lang}">{"EN" if zh else "中文"}</a>'

    theme_label = "切换配色主题" if zh else "Toggle colour theme"
    theme_text = "跟随系统" if zh else "System"

    return f"""<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(description)}">
  <meta name="theme-color" content="#fbfcfd">
  <meta name="color-scheme" content="light dark">
  <script src="assets/js/theme.js"></script>
  <style>
    html{{background:#fbfcfd;color-scheme:light}}
    html[data-theme="dark"]{{background:#11171c;color-scheme:dark}}
  </style>
  <meta property="og:title" content="{escape(title)}">
  <meta property="og:description" content="{escape(description)}">
  {head_links}
  <link rel="stylesheet" href="assets/css/academic.css">
  <script defer src="assets/js/fluid-bg.js"></script>
  <script defer src="assets/js/academic.js"></script>
</head>
<body id="top">
  <a class="skip-link" href="#main">{"跳到正文" if zh else "Skip to content"}</a>
  <header class="site-header"><div class="shell header-inner">
    <a class="site-brand" href="{home_page}">{p["primary_name"]}</a>
    <nav class="site-nav" aria-label="{'主导航' if zh else 'Main navigation'}">
      <a href="{home_page}"{current if kind == 'home' else ''}>{"主页" if zh else "Home"}</a>
      <a href="{home_page}#research">{"研究" if zh else "Research"}</a>
      <a href="{publication_page}"{current if kind == 'publications' else ''}>{"成果" if zh else "Publications"}</a>
      {lang_link}
      <button type="button" class="theme-toggle" hidden data-theme-toggle aria-label="{theme_label}" title="{theme_label}">
        {ICONS["theme"]}<span data-theme-label>{theme_text}</span>
      </button>
    </nav>
  </div></header>
  <main id="main" class="shell" tabindex="-1">{main_html}</main>
  <footer class="site-footer"><div class="shell footer-inner">
    <div><strong>{p["primary_name"]}</strong><span>{p["positions"][0]["institution"]}</span><span class="footer-updated">{'更新于 2026' if zh else 'Updated 2026'}</span></div>
    <div class="footer-links">{a('邮件联系' if zh else 'Email', 'mailto:' + p['email'])}{a('ORCID', 'https://orcid.org/' + p['orcid'])}{a('学术简历' if zh else 'CV (PDF)', asset(p['resume']))}</div>
  </div></footer>
  <button type="button" class="back-to-top" data-back-to-top aria-label="{'返回顶部' if zh else 'Back to top'}" title="{'返回顶部' if zh else 'Back to top'}">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5 5.5 12l1.4 1.4 4.1-4.1V19h2V9.3l4.1 4.1 1.4-1.4L12 5.5Z"/></svg>
  </button>
</body>
</html>
"""


pages = [
    ("en", "index.html", "home", "Jiaxuan Li | Fluid Mechanics", "Jiaxuan Li, postdoctoral researcher at the Institute of Mechanics, CAS. Research on interfacial instability, multiphase flow and shock–interface interactions."),
    ("zh-CN", "zh.html", "home", "李佳轩 | 流体力学", "李佳轩，中国科学院力学研究所博士后（特别研究助理），研究界面不稳定性、多相流动与激波–界面相互作用。"),
    ("en", "publications.html", "publications", "Publications | Jiaxuan Li", "Journal articles and doctoral thesis by Jiaxuan Li."),
    ("zh-CN", "publications-zh.html", "publications", "学术成果 | 李佳轩", "李佳轩的期刊论文和博士学位论文。"),
    ("en", "404.html", "404", "404 | Jiaxuan Li", "Page not found."),
]
for page in pages:
    (root / page[1]).write_text(document(*page), encoding="utf-8", newline="\n")
print("Generated", ", ".join(p[1] for p in pages))
