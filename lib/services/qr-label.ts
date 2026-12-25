import {QRCodeWriter,BarcodeFormat,EncodeHintType} from '@zxing/library';
export const MAX_LABELS=60;
export const labelSizes=['50x30','70x40'] as const;
export type LabelSize=typeof labelSizes[number];
export function parseLabelIds(value:string){const ids=[...new Set(value.split(',').map(x=>x.trim()).filter(Boolean))];return ids.length>0&&ids.length<=MAX_LABELS&&ids.every(id=>/^[a-zA-Z0-9_-]{1,100}$/.test(id))?ids:null;}
export function qrMatrix(value:string){
  if(!value.trim()||value.length>100)throw new Error('Código interno no válido para etiqueta QR');
  return new QRCodeWriter().encode(value,BarcodeFormat.QR_CODE,0,0,new Map([[EncodeHintType.MARGIN,4]]));
}
export function qrPath(code:string){
  const matrix=qrMatrix(code),width=matrix.getWidth(),height=matrix.getHeight();
  // Merge adjacent black modules on each row. Four-module white quiet zone is
  // already included by ZXing and is part of the SVG viewbox.
  const paths:string[]=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;){
    if(!matrix.get(x,y)){x++;continue;}
    const start=x;while(x<width&&matrix.get(x,y))x++;
    paths.push('M'+start+' '+y+'h'+(x-start)+'v1h-'+(x-start)+'z');
  }
  return {width,height,path:paths.join('')};
}
