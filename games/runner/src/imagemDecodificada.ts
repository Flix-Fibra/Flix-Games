import Phaser from 'phaser';

/** Entrega imagens grandes já decodificadas ao Canvas ou WebGL durante a partida. */
export class ImagemDecodificada extends Phaser.Loader.FileTypes.ImageFile {
  override onProcess(): void {
    const blob = this.xhrLoader?.response;
    if (!(blob instanceof Blob) || typeof createImageBitmap !== 'function') {
      super.onProcess();
      return;
    }
    this.state = Phaser.Loader.FILE_PROCESSING;
    createImageBitmap(blob, { premultiplyAlpha: 'premultiply' }).then(bitmap => {
      if (!this.loader || this.state !== Phaser.Loader.FILE_PROCESSING) {
        bitmap.close();
        return;
      }
      this.data = bitmap;
      this.onProcessComplete();
    }, () => {
      if (this.loader && this.state === Phaser.Loader.FILE_PROCESSING) super.onProcess();
    });
  }
}
