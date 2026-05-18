import { useState, type FormEvent } from "react";
import { useParams, Link, Navigate, useNavigate } from "react-router";
import { BILLBOARDS, MOCK_REQUESTS } from "~/lib/bidding-data";

const COUNTRIES = [
  { code: "US", name: "United States", phone: "+1" },
  { code: "CA", name: "Canada", phone: "+1" },
  { code: "GB", name: "United Kingdom", phone: "+44" },
  { code: "AU", name: "Australia", phone: "+61" },
  { code: "NZ", name: "New Zealand", phone: "+64" },
  { code: "DE", name: "Germany", phone: "+49" },
  { code: "FR", name: "France", phone: "+33" },
  { code: "IT", name: "Italy", phone: "+39" },
  { code: "ES", name: "Spain", phone: "+34" },
  { code: "NL", name: "Netherlands", phone: "+31" },
  { code: "SE", name: "Sweden", phone: "+46" },
  { code: "NO", name: "Norway", phone: "+47" },
  { code: "DK", name: "Denmark", phone: "+45" },
  { code: "CH", name: "Switzerland", phone: "+41" },
  { code: "AT", name: "Austria", phone: "+43" },
  { code: "BE", name: "Belgium", phone: "+32" },
  { code: "JP", name: "Japan", phone: "+81" },
  { code: "CN", name: "China", phone: "+86" },
  { code: "IN", name: "India", phone: "+91" },
  { code: "BR", name: "Brazil", phone: "+55" },
  { code: "MX", name: "Mexico", phone: "+52" },
  { code: "AR", name: "Argentina", phone: "+54" },
  { code: "SG", name: "Singapore", phone: "+65" },
  { code: "HK", name: "Hong Kong", phone: "+852" },
  { code: "TH", name: "Thailand", phone: "+66" },
  { code: "KR", name: "South Korea", phone: "+82" },
  { code: "ZA", name: "South Africa", phone: "+27" },
  { code: "AE", name: "United Arab Emirates", phone: "+971" },
  { code: "SA", name: "Saudi Arabia", phone: "+966" },
  { code: "IL", name: "Israel", phone: "+972" },
  { code: "RU", name: "Russia", phone: "+7" },
  { code: "PH", name: "Philippines", phone: "+63" },
  { code: "ID", name: "Indonesia", phone: "+62" },
  { code: "MY", name: "Malaysia", phone: "+60" },
  { code: "VN", name: "Vietnam", phone: "+84" },
  { code: "TW", name: "Taiwan", phone: "+886" },
  { code: "PK", name: "Pakistan", phone: "+92" },
  { code: "BD", name: "Bangladesh", phone: "+880" },
  { code: "NG", name: "Nigeria", phone: "+234" },
  { code: "EG", name: "Egypt", phone: "+20" },
];

export default function SubmitSchedule() {
  const { id } = useParams();
  const navigate = useNavigate();
  const billboard = BILLBOARDS.find((b) => b.id === id);
  
  const [country, setCountry] = useState("US");
  const [phone, setPhone] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const selectedCountry = COUNTRIES.find((c) => c.code === country) || COUNTRIES[0];

  if (!billboard) {
    return <Navigate to="/bidding" replace />;
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const fullPhoneNumber = `${selectedCountry.phone} ${phone}`;
    
    // Mock API call delay
    setTimeout(() => {
      MOCK_REQUESTS.push({
        id: `req-${Date.now()}`,
        billboardId: billboard.id,
        phoneNumber: fullPhoneNumber,
        timing: `${dateFrom} - ${dateTo} ${timeFrom} - ${timeTo}`,
        adContentUrl: billboard.videoUrl || billboard.photoUrl,
        status: "pending",
      });

      setIsSubmitting(false);
      setIsSuccess(true);
    }, 1500);
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border border-slate-100">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
            <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Bid Submitted!</h2>
          <p className="text-slate-500 mb-8">
            Your play request for <span className="font-semibold text-slate-700">{billboard.name}</span> has been sent. We will contact you at {selectedCountry.phone} {phone} to confirm the details.
          </p>
          <button
            onClick={() => navigate("/bidding")}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
          >
            Return to Billboards
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <Link
          to={`/bidding/${billboard.id}/preview`}
          className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-slate-900 mb-8 transition-colors"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Preview
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 p-6 text-white flex items-center gap-4">
            <div className="w-16 h-16 rounded-lg bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
              <img src={billboard.photoUrl} alt="" className="w-full h-full object-cover opacity-80" />
            </div>
            <div>
              <h2 className="text-xl font-bold">{billboard.name}</h2>
              <p className="text-sm text-slate-400">{billboard.location} • {billboard.dimension}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div>
              <h3 className="text-lg font-medium text-slate-900 mb-4">Scheduling Details</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="dateFrom" className="block text-sm font-medium text-slate-700">
                      Desired Date From
                    </label>
                    <div className="mt-1">
                      <input
                        type="date"
                        name="dateFrom"
                        id="dateFrom"
                        required
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-slate-300 rounded-md p-3 border bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dateTo" className="block text-sm font-medium text-slate-700">
                      Desired Date To
                    </label>
                    <div className="mt-1">
                      <input
                        type="date"
                        name="dateTo"
                        id="dateTo"
                        required
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-slate-300 rounded-md p-3 border bg-white"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="timeFrom" className="block text-sm font-medium text-slate-700">
                      Desired Time From
                    </label>
                    <div className="mt-1">
                      <input
                        type="time"
                        name="timeFrom"
                        id="timeFrom"
                        required
                        value={timeFrom}
                        onChange={(e) => setTimeFrom(e.target.value)}
                        className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-slate-300 rounded-md p-3 border bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="timeTo" className="block text-sm font-medium text-slate-700">
                      Desired Time To
                    </label>
                    <div className="mt-1">
                      <input
                        type="time"
                        name="timeTo"
                        id="timeTo"
                        required
                        value={timeTo}
                        onChange={(e) => setTimeTo(e.target.value)}
                        className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-slate-300 rounded-md p-3 border bg-white"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-sm text-slate-500">Choose the date and time range for your ad to run.</p>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200">
              <h3 className="text-lg font-medium text-slate-900 mb-4">Contact Information</h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="country" className="block text-sm font-medium text-slate-700">
                    Country
                  </label>
                  <div className="mt-1">
                    <select
                      name="country"
                      id="country"
                      required
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-slate-300 rounded-md p-3 border bg-white"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.phone})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
                    Phone Number
                  </label>
                  <div className="mt-1 flex gap-3">
                    <div className="flex items-center px-4 bg-slate-100 border border-slate-300 rounded-md text-slate-600 font-medium whitespace-nowrap">
                      {selectedCountry.phone}
                    </div>
                    <input
                      type="tel"
                      name="phone"
                      id="phone"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(555) 000-0000"
                      className="shadow-sm focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-slate-300 rounded-md p-3 border"
                    />
                  </div>
                  <p className="mt-2 text-sm text-slate-500">We'll use this to confirm your bid and finalize the schedule.</p>
                </div>
              </div>
            </div>

            <div className="pt-6 flex justify-end gap-4 border-t border-slate-200">
              <Link
                to={`/bidding/${billboard.id}/preview`}
                className="px-6 py-3 border border-slate-300 shadow-sm text-base font-medium rounded-lg text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || !phone || !dateFrom || !dateTo || !timeFrom || !timeTo}
                className="inline-flex justify-center items-center px-6 py-3 border border-transparent text-base font-medium rounded-lg shadow-sm text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-w-[160px]"
              >
                {isSubmitting ? (
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                ) : (
                  "Submit Bid"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
