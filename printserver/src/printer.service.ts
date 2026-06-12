import escpos from "escpos";
import USB from "escpos-usb";
import { env } from "./env.js";
import type { PrintPayload } from "./schema.js";
import { buildReceiptLines } from "./receipt.js";

export class PrinterService {
  async printReceipt(payload: PrintPayload, tokenNumber: number | string): Promise<void> {
    const device = new USB(env.PRINTER_USB_VENDOR_ID, env.PRINTER_USB_PRODUCT_ID);
    const printer = new escpos.Printer(device, { encoding: "GB18030" });
    const lines = buildReceiptLines(payload, tokenNumber);

    await new Promise<void>((resolve, reject) => {
      printer.open((error?: Error) => {
        if (error) {
          reject(new Error("Printer not found. Check USB connection."));
          return;
        }
        printer.align("CT").style("B").size(1, 1).text(lines[0]);
        printer.style("NORMAL").size(0, 0);
        for (const line of lines.slice(1)) {
          if (line === "KITCHEN COPY") printer.align("CT").style("B").text(line).style("NORMAL").align("LT");
          else printer.text(line);
        }
        printer.feed(3).cut().close(resolve);
      });
    });
  }
}
