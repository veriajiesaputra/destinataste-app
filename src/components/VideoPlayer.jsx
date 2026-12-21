import { parseVideoUrl } from '../utils/media';

/** Pemutar video destinasi: YouTube (embed HD) atau berkas MP4/WebM */
export default function VideoPlayer({ url, title = 'Video destinasi', poster }) {
  const video = parseVideoUrl(url);
  if (!video) return null;

  return (
    <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-sm">
      {video.type === 'youtube' ? (
        <iframe
          src={video.embedUrl}
          title={title}
          className="absolute inset-0 w-full h-full"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <video
          src={video.src}
          poster={poster}
          controls
          playsInline
          preload="metadata"
          className="absolute inset-0 w-full h-full object-contain"
        >
          Browser Anda tidak mendukung pemutaran video.
        </video>
      )}
    </div>
  );
}
