'use client';

/** Portal room, or a pasted Google Meet, Zoom or other link. Used when a meeting is scheduled and when it is edited. */
export default function MeetingPlaceChoice({
  ownLink,
  onOwnLink,
  link,
  onLink,
  inputClass,
  labelClass,
}: {
  ownLink: boolean;
  onOwnLink: (value: boolean) => void;
  link: string;
  onLink: (value: string) => void;
  inputClass: string;
  labelClass: string;
}) {
  return (
    <div className="space-y-3">
      <div>
        <p className={labelClass}>Where to meet</p>
        <div className="flex gap-2">
          {[{ own: false, label: 'Portal room' }, { own: true, label: 'Paste a link' }].map((choice) => (
            <button
              key={choice.label}
              type="button"
              aria-pressed={ownLink === choice.own}
              onClick={() => onOwnLink(choice.own)}
              className={`flex-1 rounded-xl py-2.5 text-sm font-semibold ${ownLink === choice.own ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'}`}
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>
      {ownLink && (
        <label className="block">
          <span className={labelClass}>Meeting link</span>
          <input
            value={link}
            onChange={(event) => onLink(event.target.value)}
            required
            inputMode="url"
            autoComplete="off"
            placeholder="Teams, Google Meet or Zoom link"
            className={inputClass}
          />
          <span className="mt-1.5 block text-xs text-gray-500">
            Microsoft Teams, Google Meet, Zoom or any other link. You can paste the whole invitation. The portal does not record who joins, so mark attendance yourself.
          </span>
        </label>
      )}
    </div>
  );
}
