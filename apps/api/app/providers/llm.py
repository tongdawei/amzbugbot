from __future__ import annotations

import json
from decimal import Decimal

import httpx

from app.core.config import get_settings
from app.models.entities import Platform
from app.providers.base import CopywritingResult


class MockLLMProvider:
    """Fast deterministic Mexican Spanish copywriter for zero-cost local dev & testing."""

    async def generate_deal_copy(
        self,
        *,
        title: str,
        platform: Platform,
        original_price_mxn: Decimal,
        final_price_mxn: Decimal,
        real_discount_pct: Decimal,
        promo_code: str | None,
        go_url: str,
        pwa_url: str,
        seller_note_zh: str | None = None,
        is_local_warehouse: bool = True,
        msi_months: int = 0,
    ) -> CopywritingResult:
        store = "Amazon México" if platform == Platform.AMAZON_MX else "Mercado Libre"
        saved = max(Decimal("0.00"), original_price_mxn - final_price_mxn)
        shipping_badge = "Envío Prime / Full desde México" if is_local_warehouse else "Envío internacional"
        msi_badge = f"Hasta {msi_months} MSI disponibles" if msi_months > 0 else "Ahorro directo en carrito"

        ai_title_es = f"{title[:95]} — {int(real_discount_pct)}% OFF en {store}"
        ai_bullets_es = [
            f"Precio final verificado: ${final_price_mxn:,.2f} MXN (ahorras ${saved:,.2f} MXN).",
            shipping_badge,
            msi_badge,
        ]
        code_line = f"🎟️ Cupón: {promo_code}\n" if promo_code else ""
        social_post_wa = (
            f"🔥 *OFERTA VERIFICADA ({int(real_discount_pct)}% OFF)* — {store}\n"
            f"📦 {title[:90]}\n"
            f"💰 Antes: ~${original_price_mxn:,.0f}~ ➡️ *Ahora: ${final_price_mxn:,.0f} MXN*\n"
            f"{code_line}"
            f"✅ {shipping_badge}\n"
            f"👉 Ver oferta y copiar cupón: {pwa_url}"
        )
        social_post_fb = (
            f"🚨 ¡Bajón de precio en {store}! ({int(real_discount_pct)}% OFF)\n\n"
            f"{title[:100]}\n"
            f"Precio normal: ${original_price_mxn:,.0f} MXN\n"
            f"Con descuento queda en: ${final_price_mxn:,.0f} MXN (ahorras ${saved:,.0f} MXN).\n\n"
            f"👇 Te dejo el enlace y el código en el PRIMER COMENTARIO para que no se oculte.\n\n"
            f"--- PRIMER COMENTARIO ---\n"
            f"{'Código: ' + promo_code + ' | ' if promo_code else ''}Link directo: {pwa_url}"
        )
        return CopywritingResult(
            ai_title_es=ai_title_es,
            ai_bullets_es=ai_bullets_es,
            social_post_wa=social_post_wa,
            social_post_fb=social_post_fb,
        )


class OpenAILLMProvider:
    """OpenAI-compatible LLM provider producing localized Mexican Spanish deal copy."""

    def __init__(self, api_key: str, base_url: str, model: str) -> None:
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model

    async def generate_deal_copy(
        self,
        *,
        title: str,
        platform: Platform,
        original_price_mxn: Decimal,
        final_price_mxn: Decimal,
        real_discount_pct: Decimal,
        promo_code: str | None,
        go_url: str,
        pwa_url: str,
        seller_note_zh: str | None = None,
        is_local_warehouse: bool = True,
        msi_months: int = 0,
    ) -> CopywritingResult:
        if not self.api_key:
            return await MockLLMProvider().generate_deal_copy(
                title=title,
                platform=platform,
                original_price_mxn=original_price_mxn,
                final_price_mxn=final_price_mxn,
                real_discount_pct=real_discount_pct,
                promo_code=promo_code,
                go_url=go_url,
                pwa_url=pwa_url,
                seller_note_zh=seller_note_zh,
                is_local_warehouse=is_local_warehouse,
                msi_months=msi_months,
            )

        store = "Amazon México" if platform == Platform.AMAZON_MX else "Mercado Libre México"
        prompt = (
            "Eres un editor experto de ofertas en México (español mexicano natural, precios en MXN). "
            "Genera un JSON estricto con las llaves: ai_title_es (máx 90 caracteres), "
            "ai_bullets_es (lista de 3 bullets cortos), social_post_wa (para canal de WhatsApp con enlace), "
            "social_post_fb (post de Facebook SIN enlaces en el cuerpo y una sección '--- PRIMER COMENTARIO ---' con código y enlace).\n"
            f"Tienda: {store}\nTítulo: {title}\nPrecio original: ${original_price_mxn} MXN\n"
            f"Precio final: ${final_price_mxn} MXN ({real_discount_pct}% OFF)\n"
            f"Cupón: {promo_code or 'Sin código'}\nEnvío local: {is_local_warehouse}\nMSI: {msi_months}\n"
            f"Nota del vendedor: {seller_note_zh or 'N/A'}\nEnlace PWA: {pwa_url}"
        )

        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self.model,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": "Responde únicamente con JSON válido."},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.4,
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)

        return CopywritingResult(
            ai_title_es=str(parsed["ai_title_es"]),
            ai_bullets_es=[str(b) for b in parsed.get("ai_bullets_es", [])][:4],
            social_post_wa=str(parsed["social_post_wa"]),
            social_post_fb=str(parsed["social_post_fb"]),
        )


def get_llm_provider():
    settings = get_settings()
    if settings.llm_provider == "openai" and settings.openai_api_key:
        return OpenAILLMProvider(
            api_key=settings.openai_api_key,
            base_url=settings.openai_base_url,
            model=settings.openai_model,
        )
    return MockLLMProvider()
