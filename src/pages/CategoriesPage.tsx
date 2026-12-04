import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { DirectionalArrowIcon } from '../components/brand/BrandLogo';

export const CategoriesPage: React.FC = () => {
  const { collections, locale, dict } = useStore();

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-10 py-12 md:py-16">
      <header className="border-b border-[#E8E4DE] pb-8 mb-10">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[#77736D]">
          {locale === 'ar' ? 'فهرس المجموعات' : 'Flagship Index'}
        </p>
        <h1 className="mt-2 font-serif text-4xl md:text-5xl text-[#191919]">
          {dict.nav.categories}
        </h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {collections.map((col) => (
          <Link
            key={col.id}
            to={`/categories/${col.slug}`}
            className="group grid grid-cols-1 sm:grid-cols-12 border border-[#E8E4DE] bg-[#FFFFFF] overflow-hidden"
          >
            <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto bg-[#E5DED2] overflow-hidden">
              <img
                src={col.image}
                alt={locale === 'ar' ? col.title.ar : col.title.en}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="sm:col-span-7 p-6 md:p-8 flex flex-col justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#77736D]">
                  {locale === 'ar' ? col.editorialKicker.ar : col.editorialKicker.en}
                </p>
                <h2 className="mt-2 font-serif text-2xl md:text-3xl text-[#191919]">
                  {locale === 'ar' ? col.title.ar : col.title.en}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#77736D]">
                  {locale === 'ar' ? col.description.ar : col.description.en}
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E8E4DE] flex items-center justify-between text-xs uppercase tracking-[0.16em] text-[#191919]">
                <span>{dict.home.discoverCategory}</span>
                <DirectionalArrowIcon className="w-4 h-4" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
