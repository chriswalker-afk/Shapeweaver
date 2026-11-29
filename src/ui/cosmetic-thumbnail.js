// Presentation-only framing of the transparent 120x168 registration canvas.
// The full source image remains the single asset used by the game renderer.
// The category-specific proportional crop is defined in styles.css, shared
// by the wardrobe cards and the results reward illustrations.
export function frameCosmeticThumbnail(container,item){
 container.setAttribute("data-category",item.category);
 container.setAttribute("data-cosmetic-frame",item.category);
}
