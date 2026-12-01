const STYLES = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4; margin: 0; }
  html, body {
    width: 210mm; height: 297mm; background: #fff;
    font-family: system-ui, -apple-system, sans-serif;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  body { position: relative; }
  .center {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    display: flex; flex-direction: column; align-items: center; gap: 20px; text-align: center;
  }
  .logo { width: 72px; height: 72px; object-fit: contain; border-radius: 8px; }
  .gym-name { font-size: 13px; color: #6b7280; letter-spacing: .08em; text-transform: uppercase; }
  .location-name { font-size: 30px; font-weight: 700; color: #111827; line-height: 1.2; }
  .qr { width: 260px; height: 260px; display: block; }
  .powered {
    position: absolute; bottom: 24px; left: 50%; transform: translateX(-50%);
    font-size: 11px; color: #9ca3af; letter-spacing: .04em; white-space: nowrap;
  }
`;

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

/**
 * Opens a printable poster. Everything is built with DOM APIs, never as an HTML
 * string: names are free text and the window shares this app's origin.
 * Returns false if the browser blocked the window.
 */
export function printCheckInQr({
  qrCode,
  locationName,
  gymName,
  logoUrl,
}: {
  qrCode: string;
  locationName: string;
  gymName: string;
  logoUrl?: string | null;
}): boolean {
  const win = window.open("", "_blank", "width=794,height=1123");
  if (!win) return false;
  const doc = win.document;
  doc.title = `Check-in QR - ${locationName}`;

  const style = doc.createElement("style");
  style.textContent = STYLES;
  doc.head.append(style);

  const element = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text?: string,
  ) => {
    const node = doc.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const images: HTMLImageElement[] = [];
  const image = (src: string, alt: string, className: string) => {
    const node = element("img", className);
    node.alt = alt;
    node.src = src;
    images.push(node);
    return node;
  };

  const center = element("div", "center");
  if (logoUrl && isHttpUrl(logoUrl)) {
    center.append(image(logoUrl, `${gymName} logo`, "logo"));
  }
  center.append(
    element("p", "gym-name", gymName),
    element("p", "location-name", locationName),
    image(qrCode, "Check-in QR code", "qr"),
  );
  doc.body.append(center, element("p", "powered", "Powered by ActiveHive"));

  // Print once the images have settled, and close only after printing.
  void Promise.all(
    images.map((node) =>
      node.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            node.onload = () => resolve();
            node.onerror = () => {
              if (node.className === "logo") node.remove();
              resolve();
            };
          }),
    ),
  ).then(() => {
    win.onafterprint = () => win.close();
    win.focus();
    win.print();
  });

  return true;
}
