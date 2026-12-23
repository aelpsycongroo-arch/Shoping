import type { Marketplace } from "./types";

export type ParsedUrl = { marketplace: Marketplace; externalId: string | null; url: string };

const on = (host: string, ...domains: string[]) => domains.some((d) => host === d || host.endsWith(`.${d}`));

/**
 * Recognises marketplace links, including ones buried in the text the Chinese apps copy when sharing.
 * Short links (e.tb.cn, qr.1688.com) carry no product id; we never follow them from the server, so externalId is null.
 */
export function parseMarketplaceUrl(input: string): ParsedUrl | null {
  const raw = input.match(/https?:\/\/[^\s"'<>，。、「」【】]+/i)?.[0]
    ?? input.trim().match(/^(?:[\w-]+\.)+(?:com|cn)\/\S+$/i)?.[0].replace(/^/, "https://");
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.username || u.password || u.port) return null;
  const h = u.hostname.toLowerCase();
  const digits = (v: string | null | undefined) => (v && /^\d{4,25}$/.test(v) ? v : null);
  const short = (marketplace: Marketplace): ParsedUrl => ({ marketplace, externalId: null, url: `https://${h}${u.pathname}${u.search}` });

  if (on(h, "taobao.com", "tmall.com", "tmall.hk", "tb.cn")) {
    const id = digits(u.searchParams.get("id")) ?? digits(u.pathname.match(/\/item\/(\d+)\.htm/)?.[1]);
    return id ? { marketplace: "taobao", externalId: id, url: `https://item.taobao.com/item.htm?id=${id}` } : short("taobao");
  }
  if (on(h, "yangkeduo.com", "pinduoduo.com")) {
    const id = digits(u.searchParams.get("goods_id"));
    const sign = u.searchParams.get("goods_sign")?.match(/^[\w-]{8,200}$/)?.[0]; // how the official API identifies products
    return id ? { marketplace: "pinduoduo", externalId: id, url: `https://mobile.yangkeduo.com/goods.html?goods_id=${id}` } : sign ? { marketplace: "pinduoduo", externalId: sign, url: `https://mobile.yangkeduo.com/goods.html?goods_sign=${encodeURIComponent(sign)}` } : short("pinduoduo");
  }
  if (on(h, "1688.com")) {
    const id = digits(u.pathname.match(/\/offer\/(\d+)\.html/)?.[1]) ?? digits(u.searchParams.get("offerId"));
    return id ? { marketplace: "1688", externalId: id, url: `https://detail.1688.com/offer/${id}.html` } : short("1688");
  }
  if (on(h, "alibaba.com")) {
    const id = digits(u.pathname.match(/_(\d+)\.html/)?.[1]);
    return id ? { marketplace: "alibaba", externalId: id, url: `https://www.alibaba.com${u.pathname}` } : short("alibaba");
  }
  return null;
}
