
/** 
 * @param {DisplayMediaStreamOptions=} options 
 * 
 **/
export default function (options) {
  return new Promise(function(resolve, reject) {
    //  async function startCapture(displayMediaOptions) {
    navigator.mediaDevices.getDisplayMedia(options).then((stream) => {
      const video = document.createElement('video')
      video.srcObject = stream
      video.addEventListener('loadedmetadata', () => {
        video.play()
        resolve({video: video})
      })
    // TODO: should this just let this propogate?
    }).catch((err) => reject(err))
  })
}
