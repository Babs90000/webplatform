import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

export const alt = `${SITE_NAME} : créez votre site avec l'IA`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const Image = (): ImageResponse =>
  new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          color: "white",
          background: "linear-gradient(135deg, #0b0f1a 0%, #1e1b4b 60%, #4338ca 100%)",
        }}
      >
        <div style={{ fontSize: 34, color: "#a5b4fc" }}>{SITE_NAME}</div>
        <div style={{ marginTop: 24, fontSize: 76, lineHeight: 1.1, maxWidth: 900 }}>
          Votre site professionnel, créé avec vous par l&apos;IA
        </div>
        <div style={{ marginTop: 36, fontSize: 32, color: "#cbd5e1" }}>
          Quelques questions, un site complet, votre nom de domaine.
        </div>
      </div>
    ),
    size,
  );

export default Image;
