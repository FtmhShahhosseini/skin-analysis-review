
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Images,
  RefreshCw,
  X,
  ScanFace,
  CheckCircle2,
  AlertCircle,
  Camera as CameraIcon,
} from 'lucide-react';

import './Camera.css';

const TASKS_VERSION = '0.10.14';
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/wasm`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const DETECTION_INTERVAL = 120;
const MAX_FILE_SIZE = 15 * 1024 * 1024;

const LANDMARKS = {
  forehead: 10,
  chin: 152,
  leftCheek: 234,
  rightCheek: 454,
  leftEye: 33,
  rightEye: 263,
  nose: 1,
};

function getObjectFitMetrics(video, container) {
  const videoWidth = video.videoWidth;
  const videoHeight = video.videoHeight;
  const boxWidth = container.clientWidth;
  const boxHeight = container.clientHeight;

  if (!videoWidth || !videoHeight || !boxWidth || !boxHeight) {
    return null;
  }

  const style = window.getComputedStyle(video);
  const fit = style.objectFit || 'cover';

  const scale =
    fit === 'contain'
      ? Math.min(boxWidth / videoWidth, boxHeight / videoHeight)
      : Math.max(boxWidth / videoWidth, boxHeight / videoHeight);

  const renderedWidth = videoWidth * scale;
  const renderedHeight = videoHeight * scale;
  const rect = video.getBoundingClientRect();

  return {
    left: rect.left + (boxWidth - renderedWidth) / 2,
    top: rect.top + (boxHeight - renderedHeight) / 2,
    width: renderedWidth,
    height: renderedHeight,
    videoWidth,
    videoHeight,
  };
}

function getFaceBounds(landmarks, video, container, mirrored) {
  const metrics = getObjectFitMetrics(video, container);

  if (!metrics) return null;

  const contourIndices = [
    10, 109, 67, 103, 54, 21, 162, 127, 234,
    93, 132, 58, 172, 136, 150, 149, 176, 148,
    152, 377, 400, 378, 379, 365, 397, 288,
    361, 323, 454, 356, 389, 251, 284, 332,
    297, 338,
  ];

  const points = contourIndices
    .map(index => landmarks[index])
    .filter(Boolean)
    .map(point => {
      const sourceX =
        (mirrored ? 1 - point.x : point.x) * metrics.videoWidth;

      const sourceY = point.y * metrics.videoHeight;

      return {
        x: metrics.left + sourceX * (metrics.width / metrics.videoWidth),
        y: metrics.top + sourceY * (metrics.height / metrics.videoHeight),
      };
    });

  if (!points.length) return null;

  return {
    minX: Math.min(...points.map(point => point.x)),
    maxX: Math.max(...points.map(point => point.x)),
    minY: Math.min(...points.map(point => point.y)),
    maxY: Math.max(...points.map(point => point.y)),
  };
}

function classifyFaceShape(landmarks, video) {
  const forehead = landmarks[LANDMARKS.forehead];
  const chin = landmarks[LANDMARKS.chin];
  const leftCheek = landmarks[LANDMARKS.leftCheek];
  const rightCheek = landmarks[LANDMARKS.rightCheek];

  if (!forehead || !chin || !leftCheek || !rightCheek) {
    return '';
  }

  const faceWidth =
    Math.abs(rightCheek.x - leftCheek.x) * video.videoWidth;

  const faceHeight =
    Math.abs(chin.y - forehead.y) * video.videoHeight;

  if (!faceWidth || !faceHeight) return '';

  const ratio = faceWidth / faceHeight;

  return ratio > 0.82 ? 'گرد' : ratio < 0.68 ? 'کشیده' : 'بیضی';
}

export default function Camera({ onCapture, onBack }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(0);

  const roomRef = useRef(null);
  const ovalRef = useRef(null);

  const lastVideoTimeRef = useRef(-1);
  const lastDetectionAtRef = useRef(0);
  const mountedRef = useRef(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [facingMode, setFacingMode] = useState('user');

  const [faceState, setFaceState] = useState('loading');
  const [faceMessage, setFaceMessage] = useState(
    'در حال آماده‌سازی تشخیص چهره...'
  );

  const [faceDetected, setFaceDetected] = useState(false);
  const [isFrontal, setIsFrontal] = useState(false);
  const [faceShape, setFaceShape] = useState('');

  const [detectorReady, setDetectorReady] = useState(false);
  const [streamVersion, setStreamVersion] = useState(0);
  const [capturing, setCapturing] = useState(false);

  // توقف کامل دوربین
  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // بارگذاری تشخیص چهره
  const loadFaceDetector = useCallback(async () => {
    try {
      const moduleUrl =
        `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VERSION}/+esm`;

      const vision = await import(/* @vite-ignore */ moduleUrl);

      const fileset =
        await vision.FilesetResolver.forVisionTasks(WASM_URL);

      const options = {
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      };

      let landmarker;

      try {
        landmarker = await vision.FaceLandmarker.createFromOptions(
          fileset,
          {
            ...options,
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'CPU',
            },
          }
        );
      } catch (cpuError) {
        console.warn('CPU detector failed. Trying GPU.', cpuError);

        landmarker = await vision.FaceLandmarker.createFromOptions(
          fileset,
          {
            ...options,
            baseOptions: {
              modelAssetPath: MODEL_URL,
              delegate: 'GPU',
            },
          }
        );
      }

      if (!mountedRef.current) {
        landmarker.close?.();
        return false;
      }

      landmarkerRef.current?.close?.();
      landmarkerRef.current = landmarker;

      setDetectorReady(true);

      return true;
    } catch (e) {
      console.warn('Face detector unavailable:', e);

      if (mountedRef.current) {
        setDetectorReady(false);
        setFaceState('manual');
        setFaceMessage(
          'تشخیص خودکار در دسترس نیست؛ صورت را وسط کادر قرار بده.'
        );
      }

      return false;
    }
  }, []);

  // فعال‌سازی دوربین
  const startCamera = useCallback(
    async (mode = facingMode) => {
      setError('');
      setLoading(true);

      setFaceDetected(false);
      setIsFrontal(false);
      setFaceShape('');

      setFaceState('loading');
      setFaceMessage('در حال فعال‌سازی دوربین...');

      lastVideoTimeRef.current = -1;
      lastDetectionAtRef.current = 0;

      stopCamera();

      try {
        if (!window.isSecureContext) {
          throw new Error(
            'برای استفاده از دوربین، سایت باید با HTTPS یا localhost باز شود.'
          );
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            'مرورگر از دسترسی به دوربین پشتیبانی نمی‌کند.'
          );
        }

        const isMobile =
          /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

        const videoConstraints = {
          facingMode: { ideal: mode },
          width: { ideal: isMobile ? 960 : 1280 },
          height: { ideal: isMobile ? 720 : 960 },
          frameRate: { ideal: 24, max: 30 },
        };

        let stream;

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
        } catch (constraintError) {
          if (
            constraintError.name !== 'OverconstrainedError' &&
            constraintError.name !== 'ConstraintNotSatisfiedError'
          ) {
            throw constraintError;
          }

          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode } },
            audio: false,
          });
        }

        if (!mountedRef.current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        streamRef.current = stream;

        const video = videoRef.current;

        if (!video) {
          throw new Error('عنصر نمایش دوربین پیدا نشد.');
        }

        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.muted = true;

        await video.play();

        setStreamVersion(version => version + 1);
        setLoading(false);

        if (!landmarkerRef.current) {
          await loadFaceDetector();
        }

        if (landmarkerRef.current && mountedRef.current) {
          setFaceMessage(
            'صورتت رو روبه‌روی دوربین و داخل کادر قرار بده.'
          );
        }
      } catch (e) {
        if (!mountedRef.current) return;

        setLoading(false);
        setFaceState('manual');

        if (
          e.name === 'NotAllowedError' ||
          e.name === 'PermissionDeniedError'
        ) {
          setError(
            'دسترسی دوربین داده نشد. مجوز دوربین را در تنظیمات مرورگر فعال کن یا از گالری عکس انتخاب کن.'
          );
        } else if (
          e.name === 'NotFoundError' ||
          e.name === 'DevicesNotFoundError'
        ) {
          setError(
            'دوربینی روی دستگاه پیدا نشد. می‌توانی از گالری عکس انتخاب کنی.'
          );
        } else if (
          e.name === 'NotReadableError' ||
          e.name === 'TrackStartError'
        ) {
          setError(
            'دوربین در برنامه دیگری در حال استفاده است. یا از گالری عکس انتخاب کن.'
          );
        } else {
          setError(
            e.message || 'فعال‌سازی دوربین ناموفق بود.'
          );
        }
      }
    },
    [facingMode, loadFaceDetector, stopCamera]
  );

  // شروع و پاک‌سازی کامپوننت
  useEffect(() => {
    mountedRef.current = true;

    startCamera();

    return () => {
      mountedRef.current = false;

      stopCamera();

      landmarkerRef.current?.close?.();
      landmarkerRef.current = null;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // تشخیص چهره زنده
  useEffect(() => {
    if (
      !detectorReady ||
      !videoRef.current ||
      !streamRef.current ||
      !roomRef.current ||
      !ovalRef.current
    ) {
      return undefined;
    }

    let active = true;

    const detect = now => {
      if (!active) return;

      const video = videoRef.current;

      if (
        video?.readyState >= 2 &&
        video.currentTime !== lastVideoTimeRef.current &&
        now - lastDetectionAtRef.current >= DETECTION_INTERVAL
      ) {
        lastVideoTimeRef.current = video.currentTime;
        lastDetectionAtRef.current = now;

        try {
          const result =
            landmarkerRef.current?.detectForVideo(video, now);

          const landmarks = result?.faceLandmarks?.[0];

          if (!landmarks) {
            setFaceDetected(false);
            setIsFrontal(false);
            setFaceShape('');

            setFaceState('missing');
            setFaceMessage(
              'چهره‌ای پیدا نشد؛ روبه‌روی دوربین قرار بگیر.'
            );
          } else {
            const leftEye = landmarks[LANDMARKS.leftEye];
            const rightEye = landmarks[LANDMARKS.rightEye];
            const nose = landmarks[LANDMARKS.nose];
            const chin = landmarks[LANDMARKS.chin];

            const faceBounds = getFaceBounds(
              landmarks,
              video,
              roomRef.current,
              facingMode === 'user'
            );

            const ovalRect =
              ovalRef.current.getBoundingClientRect();

            const faceCenterX = faceBounds
              ? (faceBounds.minX + faceBounds.maxX) / 2
              : 0;

            const faceCenterY = faceBounds
              ? (faceBounds.minY + faceBounds.maxY) / 2
              : 0;

            const faceWidth = faceBounds
              ? faceBounds.maxX - faceBounds.minX
              : 0;

            const faceHeight = faceBounds
              ? faceBounds.maxY - faceBounds.minY
              : 0;

            const ovalCenterX =
              ovalRect.left + ovalRect.width / 2;

            const ovalCenterY =
              ovalRect.top + ovalRect.height / 2;

            const normalizedCenterX =
              (faceCenterX - ovalCenterX) /
              (ovalRect.width / 2);

            const normalizedCenterY =
              (faceCenterY - ovalCenterY) /
              (ovalRect.height / 2);

            const normalizedHalfWidth =
              faceWidth / ovalRect.width;

            const normalizedHalfHeight =
              faceHeight / ovalRect.height;

            const insideGuide =
              Math.abs(normalizedCenterX) +
                normalizedHalfWidth <
                0.88 &&
              Math.abs(normalizedCenterY) +
                normalizedHalfHeight <
                0.88;

            const eyeDistance = Math.max(
              0.001,
              Math.abs(rightEye.x - leftEye.x)
            );

            const eyeMid = (leftEye.x + rightEye.x) / 2;
            const yaw = (nose.x - eyeMid) / eyeDistance;

            const eyeMidY = (leftEye.y + rightEye.y) / 2;

            const faceHeightFromEyes = Math.max(
              0.001,
              chin.y - eyeMidY
            );

            const pitch =
              (nose.y - eyeMidY) / faceHeightFromEyes;

            const frontal =
              Math.abs(yaw) < 0.18 &&
              pitch > 0.20 &&
              pitch < 0.72;

            const shape = classifyFaceShape(landmarks, video);

            setFaceDetected(true);
            setFaceShape(shape);
            setIsFrontal(insideGuide && frontal);

            if (!insideGuide) {
              setFaceState('offcenter');
              setFaceMessage(
                'صورتت رو کمی جابه‌جا کن تا کامل داخل بیضی قرار بگیره.'
              );
            } else if (Math.abs(yaw) >= 0.18) {
              setFaceState('turn');

              setFaceMessage(
                yaw > 0
                  ? 'صورتت رو کمی به سمت چپ برگردون تا روبه‌رو بشی.'
                  : 'صورتت رو کمی به سمت راست برگردون تا روبه‌رو بشی.'
              );
            } else if (pitch <= 0.20 || pitch >= 0.72) {
              setFaceState('tilt');
              setFaceMessage(
                'سرت رو صاف نگه دار و مستقیم به دوربین نگاه کن.'
              );
            } else {
              setFaceState('ready');
              setFaceMessage(
                'عالیه! چهره در کادر و روبه‌رو قرار داره.'
              );
            }
          }
        } catch (detectionError) {
          console.warn(
            'Face detection frame failed:',
            detectionError
          );
        }
      }

      rafRef.current = requestAnimationFrame(detect);
    };

    rafRef.current = requestAnimationFrame(detect);

    return () => {
      active = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, [detectorReady, streamVersion, facingMode]);

  // تغییر دوربین جلو و عقب
  const switchCamera = async () => {
    const next =
      facingMode === 'user' ? 'environment' : 'user';

    setFacingMode(next);

    await startCamera(next);
  };

  // انتخاب تصویر از گالری
  const openGallery = () => {
    setError('');
    fileInputRef.current?.click();
  };

  const chooseFile = event => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('لطفاً یک فایل تصویری معتبر انتخاب کن.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError('حجم تصویر نباید بیشتر از ۱۵ مگابایت باشد.');
      event.target.value = '';
      return;
    }

    setError('');

    stopCamera();

    // انتخاب عکس گالری و عکس دوربین هر دو از همین مسیر ادامه می‌یابند.
    onCapture?.(file);

    // امکان انتخاب دوباره همان تصویر
    event.target.value = '';
  };

  // ثبت عکس از دوربین
  const capture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState < 2) {
      setError('تصویر دوربین هنوز آماده نیست.');
      return;
    }

    if (detectorReady && (!faceDetected || !isFrontal)) {
      setError(
        'برای ثبت عکس، ابتدا صورت را روبه‌رو و کامل داخل کادر قرار بده.'
      );
      return;
    }

    setError('');
    setCapturing(true);

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext('2d');

    if (!context) {
      setCapturing(false);
      setError('امکان پردازش تصویر دوربین وجود ندارد.');
      return;
    }

    if (facingMode === 'user') {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    canvas.toBlob(
      blob => {
        if (!mountedRef.current) return;

        setCapturing(false);

        if (!blob) {
          setError('ثبت عکس ناموفق بود.');
          return;
        }

        const file = new File(
          [blob],
          `skin-scan-${Date.now()}.jpg`,
          {
            type: 'image/jpeg',
            lastModified: Date.now(),
          }
        );

        stopCamera();
        onCapture?.(file);
      },
      'image/jpeg',
      0.94
    );
  };

  const statusClass =
    faceState === 'ready'
      ? 'ready'
      : faceState === 'loading'
        ? 'checking'
        : 'warning';

  return (
    <main
      className="camera-room"
      dir="rtl"
      ref={roomRef}
    >
      <video
        ref={videoRef}
        className={`camera-live-video ${
          facingMode === 'user' ? 'mirrored' : ''
        }`}
        autoPlay
        muted
        playsInline
      />

      <div className="camera-vignette" />

      <header className="camera-room-header">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            onBack?.();
          }}
          aria-label="بازگشت"
        >
          <X />
        </button>

        <div className="camera-instruction">
          فقط صورت — نزدیک بایست — چند ثانیه ثابت بمون
        </div>
      </header>

      <div className="camera-top-hint">
        صورتت رو داخل کادر قرار بده و مستقیم به دوربین نگاه کن
      </div>

      <div
        ref={ovalRef}
        className={`camera-oval ${statusClass}`}
      >
        <span className="camera-oval-inner" />
        <span className="camera-focus-dot" />
      </div>

      <div className={`face-status ${statusClass}`}>
        <span className="face-status-icon">
          {faceState === 'ready' ? (
            <CheckCircle2 size={18} />
          ) : faceState === 'missing' ? (
            <AlertCircle size={18} />
          ) : (
            <ScanFace size={18} />
          )}
        </span>

        {faceMessage}
      </div>

      {faceDetected && detectorReady && (
        <div className="face-shape-chip">
          فرم تقریبی صورت: {faceShape}
        </div>
      )}

      {error && (
        <div className="camera-room-error" role="alert">
          {error}
        </div>
      )}

      <canvas ref={canvasRef} hidden />

      {/* ورودی گالری مستقل از وضعیت دوربین */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={chooseFile}
        hidden
      />

      <section className="camera-controls">
        <button
          type="button"
          className="camera-tool"
          onClick={openGallery}
        >
          <Images />
          <b>انتخاب تصویر</b>
        </button>

        <button
          type="button"
          className="camera-shutter"
          onClick={capture}
          disabled={
            loading ||
            capturing ||
            !streamRef.current ||
            (detectorReady && !isFrontal)
          }
          aria-label="ثبت عکس"
        >
          {capturing ? (
            <span className="camera-spinner" />
          ) : (
            <span />
          )}
        </button>

        <button
          type="button"
          className="camera-tool"
          onClick={switchCamera}
          disabled={loading || !streamRef.current}
        >
          <RefreshCw />
          <b>تغییر دوربین</b>
        </button>
      </section>

      <div className="camera-privacy">
        <span>عکس‌ها کاملاً خصوصی و امن هستند</span>
        <span className="privacy-lock">▣</span>
      </div>

      {loading && (
        <div className="camera-loading">
          <span className="camera-spinner" />
          در حال آماده‌سازی دوربین...
        </div>
      )}

      {!loading && !streamRef.current && (
        <div className="camera-no-stream">
          <CameraIcon size={18} />
          <span>
            دوربین فعال نیست؛ می‌توانی از گالری تصویر انتخاب کنی.
          </span>
        </div>
      )}
    </main>
  );
}
