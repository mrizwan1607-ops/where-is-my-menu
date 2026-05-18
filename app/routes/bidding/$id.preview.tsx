import { useState } from "react";
import { useParams, Link, Navigate } from "react-router";
import { BILLBOARDS } from "~/lib/bidding-data";

export default function AdPreview() {
  const { id } = useParams();
  const billboard = BILLBOARDS.find((b) => b.id === id);
  const [adImage, setAdImage] = useState<string | null>(null);
  const [isVideo, setIsVideo] = useState(false);

  if (!billboard) {
    return <Navigate to="/bidding" replace />;
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const url = URL.createObjectURL(file);
      setAdImage(url);
      setIsVideo(file.type.startsWith("video/"));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <Link
          to={`/bidding/${billboard.id}`}
          className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 mb-8 transition-colors"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Details
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-bold text-slate-900">Ad Preview</h1>
            <p className="mt-2 text-slate-500">
              See how your ad will look on the <span className="font-semibold">{billboard.name}</span> billboard.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* Upload Section */}
            <div className="lg:col-span-1 space-y-6">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Upload your Ad Graphic
                </label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-slate-300 border-dashed rounded-xl hover:border-indigo-400 transition-colors">
                  <div className="space-y-1 text-center">
                    <svg
                      className="mx-auto h-12 w-12 text-slate-400"
                      stroke="currentColor"
                      fill="none"
                      viewBox="0 0 48 48"
                      aria-hidden="true"
                    >
                      <path
                        d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="flex text-sm text-slate-600 justify-center">
                      <label
                        htmlFor="file-upload"
                        className="relative cursor-pointer bg-white rounded-md font-medium text-indigo-600 hover:text-indigo-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500"
                      >
                        <span>Upload a file</span>
                        <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept="image/*,video/*" />
                      </label>
                    </div>
                    <p className="text-xs text-slate-500">PNG, JPG, GIF, MP4 up to 50MB</p>
                    <p className="text-xs text-slate-500 font-medium mt-2">Required Ratio: {billboard.aspectRatio}</p>
                  </div>
                </div>
              </div>

              {adImage && (
                <div className="bg-indigo-50 rounded-lg p-4 border border-indigo-100">
                  <h3 className="text-sm font-medium text-indigo-800 mb-1">Looks good!</h3>
                  <p className="text-xs text-indigo-600">Your ad has been mapped to the billboard. Ready to proceed?</p>
                </div>
              )}
            </div>

            {/* Preview Section */}
            <div className="lg:col-span-2">
              <div className="relative rounded-2xl overflow-hidden border-4 border-slate-800 shadow-2xl bg-black">
                {/* Mock Environmental Photo */}
                <img
                  src={billboard.photoUrl}
                  alt="Billboard Environment"
                  className="w-full h-auto opacity-50 filter blur-sm grayscale"
                />
                
                {/* The Screen Area - Overlaying the Ad */}
                <div className="absolute inset-0 flex items-center justify-center p-8 md:p-16">
                  <div 
                    className="relative w-full h-full bg-slate-900 border border-slate-700 shadow-inner flex items-center justify-center overflow-hidden"
                    style={{ aspectRatio: billboard.dimension.replace('x', '/') }}
                  >
                    {adImage ? (
                      isVideo ? (
                        <video src={adImage} className="w-full h-full object-cover" autoPlay loop muted playsInline />
                      ) : (
                        <img src={adImage} alt="Your Ad" className="w-full h-full object-cover" />
                      )
                    ) : (
                      <div className="text-center text-slate-500 p-4">
                        <p className="text-lg font-medium mb-2">Ad Space</p>
                        <p className="text-sm">{billboard.dimension}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-8 flex justify-end gap-4">
                <Link
                  to={`/bidding/${billboard.id}`}
                  className="px-6 py-3 border border-slate-300 text-base font-medium rounded-lg text-slate-700 bg-white hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </Link>
                <Link
                  to={`/bidding/${billboard.id}/submit`}
                  className={`px-6 py-3 border border-transparent text-base font-medium rounded-lg shadow-sm text-white transition-colors ${
                    adImage ? "bg-indigo-600 hover:bg-indigo-700" : "bg-slate-300 cursor-not-allowed pointer-events-none"
                  }`}
                >
                  Continue to Schedule
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
