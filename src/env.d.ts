/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    shop?: import('./lib/types.ts').ShopPublic;
    refSource?: string;
  }
}
