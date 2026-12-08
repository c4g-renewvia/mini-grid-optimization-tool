'use client';

import React from 'react';
import TestDataGenerator from './TestDataGenerator';
import FileUploadArea from './FileUploadArea';
import MapSearchBar from './MapSearchBar';
import SectionHeader from '../SectionHeader';

interface DefineMarkersSectionProps {
  map: google.maps.Map | null;

  // TestDataGenerator
  selectedCount: number;
  onCountChange: (count: number) => void;
  onGenerate: () => void;
  loading: boolean;
  error: string | null;

  // FileUploadArea
  isDragOver: boolean;
  fileName: string | null;
  dataPointsLength: number;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;

  // MapSearchBar
  onPlaceSelected: (lat: number, lng: number, name: string) => void;
}

export default function DefineMarkersSection({
  map,
  selectedCount,
  onCountChange,
  onGenerate,
  loading,
  error,
  isDragOver,
  fileName,
  dataPointsLength,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileSelect,
  onPlaceSelected,
}: DefineMarkersSectionProps) {
  return (
    <section>
      <SectionHeader step={1} title='Define Markers' />

      <div className='space-y-3'>
        {/* Instructions */}
        <p className='px-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400'>
          <strong>Click</strong> the map to place a marker (<strong>×</strong>{' '}
          deletes it) · <strong>drag</strong> markers to adjust · click an{' '}
          <strong>edge</strong> to delete it. Edges can&apos;t exceed the
          constraints below.
        </p>

        {/* Google Maps Search Bar */}
        <MapSearchBar map={map} onPlaceSelected={onPlaceSelected} />

        {/* Import or generate side by side */}
        <div className='grid grid-cols-2 items-stretch gap-3'>
          <FileUploadArea
            isDragOver={isDragOver}
            fileName={fileName}
            dataPointsLength={dataPointsLength}
            loading={loading}
            error={error}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onFileSelect={onFileSelect}
          />
          <TestDataGenerator
            selectedCount={selectedCount}
            onCountChange={onCountChange}
            onGenerate={onGenerate}
            loading={loading}
            error={error}
          />
        </div>
      </div>
    </section>
  );
}
