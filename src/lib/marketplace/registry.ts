import "server-only";
import { env } from "@/lib/env";
import { Ali1688Adapter } from "./providers/ali1688";
import { GatewayAdapter } from "./providers/gateway";
import { PinduoduoAdapter } from "./providers/pinduoduo";
import { ProviderError, type Marketplace, type MarketplaceAdapter } from "./types";

class NotConnected implements MarketplaceAdapter {
  readonly provider = "none";
  readonly capabilities = { search: false, product: false, reviews: false, imageSearch: false };
  constructor(readonly marketplace: Marketplace) {}
  private fail = () => Promise.reject(new ProviderError("none", `${this.marketplace} is not connected`));
  search = this.fail; getProduct = this.fail; getReviews = this.fail; searchByImage = this.fail;
}

export function gatewayFor(m: Marketplace): GatewayAdapter | null {
  const e = env();
  const [url, key] = {
    taobao: [e.GATEWAY_TAOBAO_URL, e.GATEWAY_TAOBAO_KEY], pinduoduo: [e.GATEWAY_PINDUODUO_URL, e.GATEWAY_PINDUODUO_KEY],
    "1688": [e.GATEWAY_1688_URL, e.GATEWAY_1688_KEY], alibaba: [e.GATEWAY_ALIBABA_URL, e.GATEWAY_ALIBABA_KEY],
  }[m];
  return url && key ? new GatewayAdapter(m, url, key) : null;
}

export function adapterFor(m: Marketplace): MarketplaceAdapter {
  const e = env();
  const gateway = gatewayFor(m);
  if (gateway) return gateway;
  if (m === "1688" && e.ALI1688_APP_KEY && e.ALI1688_APP_SECRET && e.ALI1688_ACCESS_TOKEN)
    return new Ali1688Adapter({ appKey: e.ALI1688_APP_KEY, appSecret: e.ALI1688_APP_SECRET, accessToken: e.ALI1688_ACCESS_TOKEN });
  if (m === "pinduoduo" && e.PDD_CLIENT_ID && e.PDD_CLIENT_SECRET && e.PDD_PID)
    return new PinduoduoAdapter({ clientId: e.PDD_CLIENT_ID, clientSecret: e.PDD_CLIENT_SECRET, pid: e.PDD_PID });
  return new NotConnected(m);
}
