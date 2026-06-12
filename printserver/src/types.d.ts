declare module "escpos" {
  export class Printer {
    constructor(device: unknown, options?: { encoding?: string });
    open(callback: (error?: Error) => void): void;
    align(value: "LT" | "CT" | "RT"): this;
    style(value: "NORMAL" | "B" | "U" | "BU"): this;
    size(width: number, height: number): this;
    text(value: string): this;
    feed(lines?: number): this;
    cut(): this;
    close(callback?: () => void): void;
  }
}

declare module "escpos-usb" {
  export default class USB {
    constructor(vendorId?: number, productId?: number);
  }
}
