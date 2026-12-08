import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Upload } from 'lucide-react';
import { useCreateLaw } from '@/hooks/useLaws';
import { CitationSearch } from '@/components/CitationSearch';
import { toast } from 'sonner';
import { checkRequired, finishDocumentSave } from '@/lib/documentSave';
import apiClient from '@/lib/apiClient';
import { ApiResponse, Law } from '@/types/api';
import { useTranslation } from 'react-i18next';
import SourceFields from '@/components/admin/SourceFields';
import { getApiErrorMessage } from '@/lib/apiClient';
import PdfFileCard from '@/components/admin/PdfFileCard';
import { CategoryInput, DuplicateTitleWarning } from '@/components/admin/LawFormChecks';
import { useLawCategories, useLawTitleMatches } from '@/lib/lawEditorChecks';

const AdminUploadLaw: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createLawMutation = useCreateLaw();

  const [formData, setFormData] = useState({
    title: '',
    type: 'Act',
    year: '',
    enactmentDate: '',
    commencementDate: '',
    category: '',
    jurisdiction: 'South Sudan',
    publisher: '',
    gazetteVolume: '',
    gazetteIssue: '',
    gazetteDate: '',
    status: 'Active',
    summary: '',
    tags: '',
    language: 'English',
    sourceUrl: '',
    sourceProvenance: '',
    fullText: '',
    relatedLaws: [] as string[],
    amendments: '',
    amendmentIds: [] as string[],
  });

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [savingAction, setSavingAction] = useState<'DRAFT' | 'UNDER_REVIEW' | null>(null);
  const isUploading = savingAction !== null;
  const categories = useLawCategories();
  const titleMatches = useLawTitleMatches(formData.title);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.target.name === 'title') setDuplicateConfirmed(false);
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setPdfFile(e.target.files[0]);
    }
  };

  const handleSave = async (status: 'DRAFT' | 'UNDER_REVIEW') => {
    if (!checkRequired([['Title', formData.title], ['Year', formData.year]])) return;
    if (titleMatches.length > 0 && !duplicateConfirmed) {
      toast.error('A law with this title already exists. Open it, change the title, or tick "This is a different law".');
      return;
    }
    // The DOM input is the source of truth: if it holds a file React state missed, use it.
    const file = pdfFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (file && !pdfFile) setPdfFile(file);
    setSavingAction(status);

    try {
      const lawData = {
        ...formData,
        tags: formData.tags ? formData.tags.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        relatedLaws: formData.relatedLaws.length ? formData.relatedLaws : undefined,
        amendments: formData.amendments ? formData.amendments.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        amendmentIds: formData.amendmentIds.length ? formData.amendmentIds : undefined,
        year: Number(formData.year),
        fullText: formData.fullText || undefined,
        publisher: formData.publisher || undefined,
        enactmentDate: formData.enactmentDate || undefined,
        commencementDate: formData.commencementDate || undefined,
        sourceUrl: formData.sourceUrl || undefined,
        sourceProvenance: formData.sourceProvenance || undefined,
        verificationStatus: status,
      };

      const createdLaw = await createLawMutation.mutateAsync(lawData);

      const next = await finishDocumentSave({
        id: createdLaw.id,
        collection: 'laws',
        editPath: `/admin/edit-law/${createdLaw.id}`,
        doneTo: '/admin/dashboard',
        status,
        uploadPdf: file ? () => {
          const fd = new FormData();
          fd.append('file', file);
          return apiClient.post<ApiResponse<Law>>(`/upload/law/${createdLaw.id}`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } : undefined,
      });
      navigate(next);
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to upload law'));
    } finally {
      setSavingAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">{t('admin.upload.law_title')}</h1>
          <p className="text-muted-foreground">{t('admin.upload.law_subtitle')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.upload.law_details')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={e => e.preventDefault()} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label htmlFor="title">{t('admin.form.title_required')}</Label>
                  <Input id="title" name="title" value={formData.title} onChange={handleInputChange} required
                    placeholder="e.g., The Constitution of South Sudan, 2011" />
                  <DuplicateTitleWarning matches={titleMatches} />
                  {titleMatches.length > 0 && (
                    <label className="mt-2 flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={duplicateConfirmed}
                        onChange={e => setDuplicateConfirmed(e.target.checked)} />
                      This is a different law; create a separate record
                    </label>
                  )}
                </div>

                <div>
                  <Label htmlFor="type">{t('admin.form.type_required')}</Label>
                  <Select value={formData.type} onValueChange={(val) => handleSelectChange('type', val)}>
                    <SelectTrigger id="type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Constitution">Constitution</SelectItem>
                      <SelectItem value="Act">Act</SelectItem>
                      <SelectItem value="Agreement">Agreement</SelectItem>
                      <SelectItem value="Treaty">Treaty</SelectItem>
                      <SelectItem value="Bill">Bill</SelectItem>
                      <SelectItem value="Decree">Decree</SelectItem>
                      <SelectItem value="Regulation">Regulation</SelectItem>
                      <SelectItem value="Ordinance">Ordinance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="year">{t('admin.form.year_required')}</Label>
                  <Input id="year" name="year" type="number" value={formData.year} onChange={handleInputChange} required />
                </div>

                <div>
                  <Label htmlFor="enactmentDate">{t('admin.form.enactment_date')}</Label>
                  <Input id="enactmentDate" name="enactmentDate" type="date" value={formData.enactmentDate} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="commencementDate">{t('admin.form.commencement_date')}</Label>
                  <Input id="commencementDate" name="commencementDate" type="date" value={formData.commencementDate} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="category">{t('admin.form.category')}</Label>
                  <CategoryInput id="category" value={formData.category} categories={categories}
                    onChange={v => setFormData(prev => ({ ...prev, category: v }))}
                    placeholder="Choose or type a category" />
                </div>

                <div>
                  <Label htmlFor="jurisdiction">{t('admin.form.jurisdiction')}</Label>
                  <Input id="jurisdiction" name="jurisdiction" value={formData.jurisdiction} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="publisher">{t('admin.form.publisher')}</Label>
                  <Input id="publisher" name="publisher" value={formData.publisher} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="gazetteVolume">{t('laws.gazette_volume')}</Label>
                  <Input id="gazetteVolume" name="gazetteVolume" value={formData.gazetteVolume} onChange={handleInputChange}
                    placeholder="e.g., Vol. XV" />
                </div>

                <div>
                  <Label htmlFor="gazetteIssue">{t('laws.gazette_issue')}</Label>
                  <Input id="gazetteIssue" name="gazetteIssue" value={formData.gazetteIssue} onChange={handleInputChange}
                    placeholder="e.g., No. 23" />
                </div>

                <div>
                  <Label htmlFor="gazetteDate">{t('laws.gazette_date')}</Label>
                  <Input id="gazetteDate" name="gazetteDate" type="date" value={formData.gazetteDate} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="status">{t('admin.form.status')}</Label>
                  <Select value={formData.status} onValueChange={(val) => handleSelectChange('status', val)}>
                    <SelectTrigger id="status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Repealed">Repealed</SelectItem>
                      <SelectItem value="Amended">Amended</SelectItem>
                      <SelectItem value="Draft">Draft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="language">{t('admin.form.language')}</Label>
                  <Select value={formData.language} onValueChange={(val) => handleSelectChange('language', val)}>
                    <SelectTrigger id="language"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="English">English</SelectItem>
                      <SelectItem value="Arabic">Arabic</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="summary">{t('admin.form.summary')}</Label>
                  <Textarea id="summary" name="summary" value={formData.summary} onChange={handleInputChange} rows={4}
                    placeholder="Brief description of the law..." />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="tags">{t('admin.form.tags_hint')}</Label>
                  <Input id="tags" name="tags" value={formData.tags} onChange={handleInputChange}
                    placeholder="e.g., constitution, rights, governance" />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="fullText">{t('admin.form.full_text')}</Label>
                  <Textarea id="fullText" name="fullText" value={formData.fullText} onChange={handleInputChange} rows={6} />
                </div>

                <div>
                  <Label>{t('admin.form.related_laws')}</Label>
                  <CitationSearch
                    type="law"
                    value={formData.relatedLaws}
                    onChange={ids => setFormData(prev => ({ ...prev, relatedLaws: ids }))}
                  />
                </div>

                <div>
                  <Label>Amending Laws</Label>
                  <CitationSearch
                    type="law"
                    value={formData.amendmentIds}
                    onChange={ids => setFormData(prev => ({ ...prev, amendmentIds: ids }))}
                    placeholder="Search for laws that amend this law…"
                  />
                </div>

                <div>
                  <Label htmlFor="amendments">Amendment Notes (legacy text)</Label>
                  <Input id="amendments" name="amendments" value={formData.amendments} onChange={handleInputChange}
                    placeholder="e.g. Amended by Act No. 3, 2018" />
                </div>

                <SourceFields sourceUrl={formData.sourceUrl} sourceProvenance={formData.sourceProvenance}
                  onChange={handleInputChange} className="md:col-span-2" />

                <div className="md:col-span-2">
                  <Label htmlFor="pdfFile">{t('admin.form.pdf_document')}</Label>
                  <div className="mt-2">
                    <Input id="pdfFile" ref={fileInputRef} type="file" accept=".pdf" onChange={handleFileChange} className="cursor-pointer" />
                    {pdfFile && <PdfFileCard source={pdfFile} label="Attached PDF" />}
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <Button type="button" variant="outline" disabled={isUploading}
                  onClick={() => handleSave('DRAFT')}>
                  {savingAction === 'DRAFT' ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('admin.form.uploading')}</>
                  ) : (
                    <><Upload className="mr-2 h-4 w-4" />Save as Draft</>
                  )}
                </Button>
                <Button type="button" disabled={isUploading}
                  onClick={() => handleSave('UNDER_REVIEW')}>
                  {savingAction === 'UNDER_REVIEW' ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('admin.form.uploading')}</>
                  ) : (
                    <>Submit for Review</>
                  )}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/admin/dashboard')}>
                  {t('admin.form.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default AdminUploadLaw;
