// Keep the chapter index usable if the remotely hosted photo is unavailable.
const photo = document.querySelector('.trailer-photo');
const frame = document.querySelector('.photo-frame');
const photoError = document.querySelector('.photo-error');
function showPhotoError() {
  frame.classList.add('image-failed');
  photoError.hidden = false;
}
photo.addEventListener('error', showPhotoError);
if (photo.complete && photo.naturalWidth === 0) showPhotoError();
