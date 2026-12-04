// Shared frame for the sign-in steps.
export default function AuthShell({ title, children, onSubmit }) {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-gray-900 p-8 rounded-2xl w-full max-w-md border border-gray-700 text-white"
        noValidate
      >
        <h1 className="text-2xl font-bold text-yellow-400 mb-6 text-center">{title}</h1>
        {children}
      </form>
    </div>
  );
}

export const authInput =
  "w-full p-3 rounded-lg bg-gray-800 text-white placeholder-gray-500 border border-gray-700 focus:outline-none focus:ring-2 focus:ring-yellow-400";
export const authButton =
  "w-full bg-yellow-500 hover:bg-yellow-600 text-black font-semibold py-3 rounded-lg disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white";
export const authLabel = "block text-sm text-gray-300 mb-2";
