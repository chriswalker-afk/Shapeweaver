// Separate presentation framing for art registered to 120x168. The
// actual renderer always uses the full registered canvas.
export const THUMBNAIL_FRAMES=Object.freeze({
 robe:Object.freeze({viewBox:"8 0 90 151"}),
 scarf:Object.freeze({viewBox:"0 52 53 54"}),
 staff:Object.freeze({viewBox:"80 38 40 119"}),
 effect:Object.freeze({viewBox:"4 13 112 142"})
});
export function frameCosmeticThumbnail(container,item){
 container.setAttribute("data-category",item.category);
 // CSS uses a centred clipping frame and a proportional intrinsic image.
 // Keep a single image node, so the art is shared with the release catalogue.
 container.setAttribute("data-cosmetic-frame",item.category);
 return THUMBNAIL_FRAMES[item.category]??null;
}
